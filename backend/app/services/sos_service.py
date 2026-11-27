"""SOS: trusted contacts with explicit consent, help requests and honest delivery status.

Nothing in this module is ever triggered automatically: an alert exists only because the
user pressed the button and confirmed. Emergency services are reached by the user's own
phone call (tel: link in the app), never by this backend.
"""

import logging
import time
import uuid
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_token, new_opaque_token, utcnow
from app.models import SosAlert, SosNotification, SupportPlan, TrustedContact, User, UserPreferences
from app.services import notify_providers
from app.services.safety import crisis_resources

logger = logging.getLogger("moodbalance.sos")

SITUATIONS = {
    "self_harm_fear": "Je crains de me faire du mal",
    "suicidal_thoughts": "J'ai des pensées suicidaires et j'ai besoin de parler à quelqu'un",
    "may_act": "Je pense pouvoir passer à l'acte",
    "immediate_danger": "Je suis en danger immédiat",
    "contact_trusted": "Je souhaite contacter une personne de confiance",
}
RETRY_DELAYS = [0, 2, 5]  # seconds between attempts (overridable in tests)


# ---------------------------------------------------------------- helpers


def _link(path: str) -> str:
    return f"{get_settings().public_base_url.rstrip('/')}/api/v1{path}"


def _history(n: SosNotification, new_status: str, detail: str | None = None) -> None:
    n.status = new_status
    n.status_history = [*(n.status_history or []), {"status": new_status, "at": utcnow().isoformat(), "detail": detail}]


def usable_channels(c: TrustedContact) -> list[str]:
    """Channels chosen by the user, with coordinates, and proven by the consent link."""
    out = []
    for ch in c.channels or []:
        if ch == "sms" and c.phone and ch in (c.verified_channels or []):
            out.append(ch)
        if ch == "email" and c.email and ch in (c.verified_channels or []):
            out.append(ch)
    return out


def _emergency_line(db: Session, user: User) -> str:
    prefs = db.scalar(select(UserPreferences).where(UserPreferences.user_id == user.id))
    res = crisis_resources(prefs.country if prefs else None)
    if res["emergency"]:
        first = res["emergency"][0]
        return (
            f"Si vous pensez que {user.display_name} est en danger immédiat, appelez les secours : "
            f"{first['name']} {first['phone']}. MoodBalance ne les a pas prévenus."
        )
    return (
        f"Si vous pensez que {user.display_name} est en danger immédiat, appelez les services d'urgence. "
        "MoodBalance ne les a pas prévenus."
    )


def _map_link(location: str) -> str:
    lat, lon = location.split(",")
    return f"https://www.openstreetmap.org/?mlat={lat}&mlon={lon}"


# ---------------------------------------------------------------- consent


def send_invitation(db: Session, user: User, contact: TrustedContact) -> str:
    """Send the consent request on the first chosen channel. The link proves the channel works."""
    token = new_opaque_token()
    contact.consent_token_hash = hash_token(token)
    contact.consent_status = "pending" if contact.consent_status != "accepted" else contact.consent_status
    link = _link(f"/sos/consent/{token}")
    who = "son professionnel de santé" if contact.kind == "professional" else "une personne de confiance"
    text = (
        f"{user.display_name} souhaite vous désigner comme {who} dans MoodBalance. "
        "En acceptant, vous pourrez recevoir un message si cette personne demande de l'aide. "
        f"Vous n'aurez accès à aucune de ses données. Répondre : {link}"
    )
    sent_on = None
    for ch in contact.channels or []:
        if ch == "sms" and contact.phone:
            r = notify_providers.providers["sms"].send(contact.phone, text)
        elif ch == "email" and contact.email:
            subject = "MoodBalance — demande de contact de confiance"
            r = notify_providers.providers["email"].send(contact.email, subject, text)
        else:
            continue
        if r.accepted:
            sent_on = ch
            break
    contact.consent_channel = sent_on
    contact.consent_sent_at = utcnow() if sent_on else None
    db.commit()
    return token


def answer_consent(db: Session, token: str, accept: bool) -> TrustedContact:
    contact = db.scalar(select(TrustedContact).where(TrustedContact.consent_token_hash == hash_token(token)))
    if contact is None or contact.consent_status == "revoked":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lien invalide ou expiré")
    contact.consent_status = "accepted" if accept else "declined"
    contact.consent_at = utcnow()
    if accept:
        channels = set(contact.verified_channels or [])
        if contact.consent_channel:
            channels.add(contact.consent_channel)
        contact.verified_channels = sorted(channels)
    else:
        contact.verified_channels = []
    db.commit()
    return contact


# ---------------------------------------------------------------- alerts


def create_alert(
    db: Session,
    user: User,
    situation: str,
    include_professional: bool,
    contact_ids: list[uuid.UUID] | None,
    location: str | None,
) -> SosAlert:
    settings = get_settings()
    hour_ago = utcnow() - timedelta(hours=1)
    recent = db.scalar(select(func.count()).where(SosAlert.user_id == user.id, SosAlert.created_at >= hour_ago)) or 0
    if recent >= settings.sos_max_alerts_per_hour:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Plusieurs alertes viennent d'être envoyées. Tu peux toujours appeler les secours directement.",
        )
    plan = db.scalar(select(SupportPlan).where(SupportPlan.user_id == user.id))
    alert = SosAlert(
        user_id=user.id,
        situation=situation,
        include_professional=include_professional,
        location=location,
        personal_message=plan.alert_message if plan else None,
    )
    db.add(alert)

    q = select(TrustedContact).where(TrustedContact.user_id == user.id, TrustedContact.consent_status == "accepted")
    contacts = sorted(db.scalars(q), key=lambda c: c.priority)
    for c in contacts:
        if c.kind == "professional" and not include_professional:
            continue
        if c.kind == "person":
            if contact_ids is not None and c.id not in contact_ids:
                continue
            if contact_ids is None and not c.notify_simultaneously:
                continue  # later-priority people are reached in a second, explicit step
        for ch in usable_channels(c):
            n = SosNotification(
                contact_id=c.id,
                recipient_label=c.name,
                recipient_kind=c.kind,
                channel=ch,
                ack_token_hash=hash_token(new_opaque_token()),  # replaced at dispatch; unique per row
                status_history=[],
            )
            _history(n, "created")
            alert.notifications.append(n)
    db.flush()
    db.commit()
    db.refresh(alert)
    return alert


def _message(db: Session, user: User, alert: SosAlert, n: SosNotification, ack_link: str) -> tuple[str, str]:
    professional = n.recipient_kind == "professional"
    lines = [
        "ALERTE MOODBALANCE — DEMANDE D'AIDE",
        "",
        (
            f"{user.display_name}, qui vous a désigné comme "
            f"{'professionnel de santé' if professional else 'contact de confiance'}, "
            "traverse un moment de détresse et demande à être contacté(e) rapidement."
        ),
        "Merci d'essayer de la joindre dès que possible et de vérifier qu'elle est en sécurité.",
        _emergency_line(db, user),
    ]
    if alert.personal_message:
        lines += ["", f"Son message : « {alert.personal_message} »"]
    if alert.location:
        lines += ["", f"Position partagée volontairement : {_map_link(alert.location)}"]
    lines += ["", f"Indiquez que vous avez bien reçu ce message : {ack_link}"]
    body = "\n".join(lines)
    sms = (
        f"MoodBalance : {user.display_name} demande de l'aide et souhaite être contacté(e) rapidement. "
        f"{_emergency_line(db, user)}"
        + (f" Message : {alert.personal_message}" if alert.personal_message else "")
        + (f" Position : {_map_link(alert.location)}" if alert.location else "")
        + f" Reçu ? {ack_link}"
    )
    return body, sms


def dispatch(db: Session, alert_id: uuid.UUID, only_failed: bool = False) -> None:
    """Send (or re-send) every notification of an alert, with bounded retries."""
    alert = db.get(SosAlert, alert_id)
    if alert is None:
        return
    user = db.get(User, alert.user_id)
    settings = get_settings()
    for n in alert.notifications:
        if n.status in ("sent", "delivered", "acknowledged") or (only_failed and n.status != "failed"):
            continue
        contact = db.get(TrustedContact, n.contact_id) if n.contact_id else None
        if contact is None or contact.consent_status != "accepted":
            _history(n, "failed", "Contact supprimé ou autorisation retirée")
            n.error = "Contact supprimé ou autorisation retirée"
            db.commit()
            continue
        token = new_opaque_token()
        n.ack_token_hash = hash_token(token)
        body, sms = _message(db, user, alert, n, _link(f"/sos/ack/{token}"))
        for attempt in range(settings.sos_max_attempts):
            if attempt and RETRY_DELAYS[min(attempt, len(RETRY_DELAYS) - 1)]:
                time.sleep(RETRY_DELAYS[min(attempt, len(RETRY_DELAYS) - 1)])
            n.attempts += 1
            _history(n, "sending")
            db.commit()
            if n.channel == "sms":
                callback = _link(f"/sos/provider/sms-status?secret={settings.sos_webhook_secret}")
                r = notify_providers.providers["sms"].send(contact.phone, sms, status_callback=callback)
            else:
                r = notify_providers.providers["email"].send(contact.email, "ALERTE MOODBALANCE — demande d'aide", body)
            if r.accepted:
                n.provider_message_id = r.provider_message_id
                n.error = None
                _history(n, "sent")
                db.commit()
                break
            n.error = r.error
            _history(n, "failed", r.error)
            db.commit()
            if r.error and "configuré" in r.error:
                break  # retrying cannot help without a provider


def acknowledge(db: Session, token: str) -> SosNotification:
    n = db.scalar(select(SosNotification).where(SosNotification.ack_token_hash == hash_token(token)))
    if n is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lien invalide")
    if n.status != "acknowledged":
        n.acknowledged_at = utcnow()
        _history(n, "acknowledged")
        db.commit()
    return n


def provider_status(db: Session, message_id: str, provider_status_value: str) -> None:
    """Map provider delivery callbacks. Only 'delivered' and definitive failures change state."""
    n = db.scalar(select(SosNotification).where(SosNotification.provider_message_id == message_id))
    if n is None or n.status == "acknowledged":
        return
    if provider_status_value == "delivered":
        _history(n, "delivered")
    elif provider_status_value in ("failed", "undelivered"):
        n.error = "Non distribué selon le fournisseur"
        _history(n, "failed", n.error)
    db.commit()

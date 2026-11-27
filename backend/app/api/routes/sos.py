"""SOS: trusted contacts (with their consent) and help requests sent by the user.

Emergency services (SAMU…) are never contacted by these routes: the app opens the phone
dialer and the user places the call. An SMS or email to an emergency number is not an
official alert, so nothing here ever sends one.
"""

import html
import uuid

from fastapi import APIRouter, BackgroundTasks, Form, HTTPException, Query, Request, Response, status
from fastapi.responses import HTMLResponse
from sqlalchemy import select

from app.api.deps import DB, CurrentUser
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import SosAlert, TrustedContact
from app.schemas.sos import AlertIn, AlertOut, ContactIn, ContactOut, ContactUpdate
from app.services import sos_service

router = APIRouter(prefix="/sos", tags=["sos"])
public = APIRouter(prefix="/sos", tags=["sos-public"])


def _out(c: TrustedContact) -> ContactOut:
    out = ContactOut.model_validate(c)
    out.can_be_alerted = c.consent_status == "accepted" and bool(sos_service.usable_channels(c))
    return out


def _contact(db: DB, user, contact_id: uuid.UUID) -> TrustedContact:
    c = db.get(TrustedContact, contact_id)
    if c is None or c.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Contact introuvable")
    return c


def _alert(db: DB, user, alert_id: uuid.UUID) -> SosAlert:
    a = db.get(SosAlert, alert_id)
    if a is None or a.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Alerte introuvable")
    return a


def _dispatch_in_background(alert_id: uuid.UUID, only_failed: bool = False) -> None:
    with SessionLocal() as db:
        sos_service.dispatch(db, alert_id, only_failed=only_failed)


# ---------------------------------------------------------------- contacts


@router.get("/contacts", response_model=list[ContactOut])
def list_contacts(user: CurrentUser, db: DB):
    q = select(TrustedContact).where(TrustedContact.user_id == user.id).order_by(TrustedContact.priority)
    return [_out(c) for c in db.scalars(q)]


@router.post("/contacts", response_model=ContactOut, status_code=status.HTTP_201_CREATED)
def add_contact(data: ContactIn, user: CurrentUser, db: DB):
    count = len(list(db.scalars(select(TrustedContact.id).where(TrustedContact.user_id == user.id))))
    if count >= 10:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "10 contacts au maximum")
    c = TrustedContact(user_id=user.id, **data.model_dump(), verified_channels=[])
    db.add(c)
    db.commit()
    sos_service.send_invitation(db, user, c)  # consent first: no alert before they accept
    db.refresh(c)
    return _out(c)


@router.patch("/contacts/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: uuid.UUID, data: ContactUpdate, user: CurrentUser, db: DB):
    c = _contact(db, user, contact_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        if value is not None or key == "relationship_label":
            setattr(c, key, value)
    db.commit()
    db.refresh(c)
    return _out(c)


@router.post("/contacts/{contact_id}/invite", response_model=ContactOut)
def resend_invitation(contact_id: uuid.UUID, user: CurrentUser, db: DB):
    c = _contact(db, user, contact_id)
    if c.consent_status == "revoked":
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette personne a retiré son accord")
    sos_service.send_invitation(db, user, c)
    db.refresh(c)
    return _out(c)


@router.delete("/contacts/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(contact_id: uuid.UUID, user: CurrentUser, db: DB):
    db.delete(_contact(db, user, contact_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------- alerts


@router.post("/alerts", response_model=AlertOut, status_code=status.HTTP_201_CREATED)
def send_alert(data: AlertIn, background: BackgroundTasks, user: CurrentUser, db: DB):
    """Explicit, one-tap help request to the user's own contacts. Never to emergency services."""
    alert = sos_service.create_alert(
        db, user, data.situation, data.include_professional, data.contact_ids, data.location
    )
    if alert.notifications:
        background.add_task(_dispatch_in_background, alert.id)
    return alert


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(user: CurrentUser, db: DB, limit: int = Query(default=10, ge=1, le=50)):
    q = select(SosAlert).where(SosAlert.user_id == user.id).order_by(SosAlert.created_at.desc()).limit(limit)
    return list(db.scalars(q))


@router.get("/alerts/{alert_id}", response_model=AlertOut)
def get_alert(alert_id: uuid.UUID, user: CurrentUser, db: DB):
    alert = _alert(db, user, alert_id)
    db.refresh(alert)
    return alert


@router.post("/alerts/{alert_id}/retry", response_model=AlertOut)
def retry_alert(alert_id: uuid.UUID, background: BackgroundTasks, user: CurrentUser, db: DB):
    alert = _alert(db, user, alert_id)
    background.add_task(_dispatch_in_background, alert.id, True)
    return alert


@router.post("/alerts/{alert_id}/resolve", response_model=AlertOut)
def resolve_alert(alert_id: uuid.UUID, user: CurrentUser, db: DB):
    from app.core.security import utcnow

    alert = _alert(db, user, alert_id)
    alert.resolved_at = alert.resolved_at or utcnow()
    db.commit()
    db.refresh(alert)
    return alert


# ---------------------------------------------------------------- public pages (recipients)


def _page(title: str, body: str) -> HTMLResponse:
    return HTMLResponse(
        "<!doctype html><html lang='fr'><head><meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        f"<title>{html.escape(title)}</title><style>body{{font:17px/1.5 system-ui,sans-serif;max-width:32rem;"
        "margin:2rem auto;padding:0 1rem;color:#222}button{font:inherit;padding:.7rem 1.2rem;margin:.3rem .3rem 0 0;"
        "border-radius:999px;border:1px solid #333;background:#fff}button.p{background:#2f3a8f;color:#fff;border:0}"
        "</style></head><body>"
        f"<h1>{html.escape(title)}</h1>{body}</body></html>",
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


@public.get("/consent/{token}", response_class=HTMLResponse, include_in_schema=False)
def consent_page(token: str, db: DB):
    contact = db.scalar(
        select(TrustedContact).where(TrustedContact.consent_token_hash == sos_service.hash_token(token))
    )
    if contact is None or contact.consent_status == "revoked":
        return _page("Lien invalide", "<p>Ce lien n'est plus valable.</p>")
    from app.models import User

    who = html.escape(db.get(User, contact.user_id).display_name)
    return _page(
        "Devenir contact de confiance",
        f"<p><strong>{who}</strong> souhaite pouvoir vous envoyer un message s'il ou elle demande de l'aide "
        "depuis MoodBalance.</p><p>Vous n'aurez accès à aucune de ses données. Vous pourrez retirer votre accord "
        "à tout moment avec ce même lien. MoodBalance ne remplace pas les secours : en cas de danger immédiat, "
        "appelez les services d'urgence.</p>"
        "<form method='post'><button class='p' name='accept' value='true'>J'accepte</button>"
        "<button name='accept' value='false'>Je refuse</button></form>",
    )


@public.post("/consent/{token}", response_class=HTMLResponse, include_in_schema=False)
def consent_answer(token: str, db: DB, accept: bool = Form(...)):
    sos_service.answer_consent(db, token, accept)
    if accept:
        return _page(
            "Merci",
            "<p>Votre accord est enregistré. Vous pourrez être prévenu(e) si une demande d'aide est envoyée.</p>",
        )
    return _page("C'est noté", "<p>Vous ne recevrez aucune alerte.</p>")


@public.get("/ack/{token}", response_class=HTMLResponse, include_in_schema=False)
def ack_page(token: str):
    # GET never acknowledges: link previews must not pretend that someone has read the alert.
    return _page(
        "Demande d'aide reçue ?",
        "<p>Confirmez que vous avez bien reçu ce message. La personne verra que vous l'avez lu.</p>"
        "<form method='post'><button class='p'>J'ai bien reçu le message</button></form>"
        "<p>En cas de danger immédiat, appelez les services d'urgence.</p>",
    )


@public.post("/ack/{token}", response_class=HTMLResponse, include_in_schema=False)
def ack(token: str, db: DB):
    sos_service.acknowledge(db, token)
    return _page(
        "Merci", "<p>La personne verra que vous avez reçu son message. Essayez de la joindre dès que possible.</p>"
    )


@public.post("/provider/sms-status", include_in_schema=False)
async def sms_status(request: Request, db: DB, secret: str = Query(...)):
    if secret != get_settings().sos_webhook_secret:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Interdit")
    form = await request.form()
    sid, value = form.get("MessageSid"), form.get("MessageStatus")
    if sid and value:
        sos_service.provider_status(db, str(sid), str(value))
    return Response(status_code=status.HTTP_204_NO_CONTENT)

"""Outbound message providers used by the SOS system.

Each provider returns a ProviderResult. "accepted" means the provider took the message
(status "sent"), never that it reached the phone or inbox: delivery is only recorded when
the provider confirms it through its status callback.
"""

import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.services.email import send_email

logger = logging.getLogger("moodbalance.notify")


@dataclass
class ProviderResult:
    accepted: bool
    provider_message_id: str | None = None
    error: str | None = None


class SmsProvider:
    """Twilio-compatible REST API (Messages resource)."""

    def send(self, to: str, body: str, status_callback: str | None = None) -> ProviderResult:
        s = get_settings()
        if not (s.twilio_account_sid and s.twilio_auth_token and s.twilio_from_number):
            return ProviderResult(False, error="Aucun fournisseur SMS configuré")
        data = {"To": to, "From": s.twilio_from_number, "Body": body}
        if status_callback:
            data["StatusCallback"] = status_callback
        try:
            r = httpx.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_account_sid}/Messages.json",
                data=data,
                auth=(s.twilio_account_sid, s.twilio_auth_token),
                timeout=10,
            )
        except httpx.HTTPError:
            logger.exception("SMS provider unreachable")
            return ProviderResult(False, error="Fournisseur SMS injoignable")
        if r.status_code >= 400:
            return ProviderResult(False, error=f"Refusé par le fournisseur SMS ({r.status_code})")
        return ProviderResult(True, provider_message_id=r.json().get("sid"))


class EmailProvider:
    def send(self, to: str, subject: str, body: str) -> ProviderResult:
        if not get_settings().smtp_host:
            return ProviderResult(False, error="Aucun serveur email configuré")
        ok = send_email(to, subject, body)
        return ProviderResult(ok, error=None if ok else "Échec de l'envoi de l'email")


# Replaceable in tests
providers: dict[str, object] = {"sms": SmsProvider(), "email": EmailProvider()}

"""Transactional email. Uses SMTP when configured; otherwise does nothing (and never
logs the content, which may contain a reset token)."""

import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger("moodbalance.email")


def send_email(to: str, subject: str, body: str) -> bool:
    settings = get_settings()
    if not settings.smtp_host:
        logger.warning("SMTP not configured: email '%s' not sent", subject)
        return False
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            smtp.starttls()
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password or "")
            smtp.send_message(msg)
        return True
    except (smtplib.SMTPException, OSError):
        logger.exception("Email delivery failed")
        return False


def send_password_reset(to: str, token: str) -> bool:
    settings = get_settings()
    link = f"{settings.password_reset_url}?token={token}"
    body = (
        "Bonjour,\n\n"
        "Une demande de réinitialisation du mot de passe MoodBalance a été faite pour ce compte.\n"
        f"Ouvre ce lien sur ton téléphone (valable {settings.password_reset_ttl_minutes} minutes) :\n"
        f"{link}\n\n"
        f"Ou saisis ce code dans l'application : {token}\n\n"
        "Si tu n'es pas à l'origine de cette demande, tu peux ignorer ce message.\n"
    )
    return send_email(to, "Réinitialisation de ton mot de passe MoodBalance", body)


VERIFICATION_TTL_MINUTES = 30


def send_verification_code(to: str, code: str) -> bool:
    body = (
        "Bonjour,\n\n"
        f"Voici ton code de vérification MoodBalance : {code}\n"
        f"Il est valable {VERIFICATION_TTL_MINUTES} minutes.\n\n"
        "Si tu n'as pas créé de compte MoodBalance, tu peux ignorer ce message.\n"
    )
    return send_email(to, "Ton code de vérification MoodBalance", body)

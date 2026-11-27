"""Authentication: registration, login with lockout, rotating refresh tokens,
password reset, account deletion."""

import secrets
import uuid
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    hash_password,
    hash_token,
    new_opaque_token,
    password_needs_rehash,
    utcnow,
    verify_password,
)
from app.models import (
    AuthSession,
    ConsentRecord,
    EmailVerificationCode,
    NotificationPreferences,
    PasswordResetToken,
    User,
    UserPreferences,
)
from app.schemas.auth import CONSENT_VERSION, REQUIRED_CONSENTS, RegisterIn, TokenPair
from app.services import email as email_service
from app.services.timeutils import as_aware

MAX_FAILED_LOGINS = 5
LOCKOUT_MINUTES = 15
# Constant dummy hash so that unknown emails take as long as wrong passwords (anti-enumeration)
_DUMMY_HASH = hash_password("dummy-password-For-timing-1")

INVALID_CREDENTIALS = HTTPException(status.HTTP_401_UNAUTHORIZED, "Email ou mot de passe incorrect")


def _normalise_email(email: str) -> str:
    return email.strip().lower()


def issue_tokens(db: Session, user: User, device_name: str | None) -> TokenPair:
    settings = get_settings()
    refresh = new_opaque_token()
    session = AuthSession(
        user_id=user.id,
        refresh_token_hash=hash_token(refresh),
        device_name=device_name,
        expires_at=utcnow() + timedelta(days=settings.refresh_token_ttl_days),
        last_used_at=utcnow(),
    )
    db.add(session)
    db.flush()
    access, access_exp = create_access_token(user.id, session.id)
    db.commit()
    return TokenPair(access_token=access, refresh_token=refresh, access_token_expires_at=access_exp)


def register(db: Session, data: RegisterIn) -> tuple[User, TokenPair]:
    granted = {c.consent_type for c in data.consents if c.granted}
    missing = [c for c in REQUIRED_CONSENTS if c not in granted]
    if missing:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Le consentement aux conditions et au traitement des données de bien-être est requis",
        )
    email = _normalise_email(data.email)
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Un compte existe déjà avec cet email")

    user = User(email=email, password_hash=hash_password(data.password), display_name=data.display_name)
    db.add(user)
    db.flush()
    db.add(UserPreferences(user_id=user.id, timezone=data.timezone, locale=data.locale))
    db.add(NotificationPreferences(user_id=user.id))
    for c in data.consents:
        db.add(ConsentRecord(user_id=user.id, consent_type=c.consent_type, version=CONSENT_VERSION, granted=c.granted))
    db.flush()
    tokens = issue_tokens(db, user, data.device_name)
    return user, tokens


def login(db: Session, email: str, password: str, device_name: str | None) -> TokenPair:
    user = db.scalar(select(User).where(User.email == _normalise_email(email)))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        raise INVALID_CREDENTIALS
    if user.locked_until and as_aware(user.locked_until) > utcnow():
        # Anti-enumeration: a wrong password on a locked account gets the same answer (and the
        # same Argon2 cost) as an unknown email. Only the account owner learns about the lock.
        if not verify_password(password, user.password_hash):
            raise INVALID_CREDENTIALS
        raise HTTPException(
            status.HTTP_423_LOCKED,
            "Compte temporairement verrouillé après plusieurs tentatives. Réessaie plus tard.",
        )
    if not verify_password(password, user.password_hash):
        user.failed_login_count += 1
        if user.failed_login_count >= MAX_FAILED_LOGINS:
            user.locked_until = utcnow() + timedelta(minutes=LOCKOUT_MINUTES)
            user.failed_login_count = 0
        db.commit()
        raise INVALID_CREDENTIALS
    if not user.is_active:
        raise INVALID_CREDENTIALS

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = utcnow()
    if password_needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    return issue_tokens(db, user, device_name)


def refresh(db: Session, refresh_token: str) -> TokenPair:
    token_hash = hash_token(refresh_token)
    session = db.scalar(select(AuthSession).where(AuthSession.refresh_token_hash == token_hash))
    if session is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session invalide")
    if session.revoked_at is not None:
        # A revoked token was replayed: likely theft. Revoke every session of the user.
        revoke_all_sessions(db, session.user_id)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session invalide")
    if as_aware(session.expires_at) <= utcnow():
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expirée")
    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session invalide")

    # Rotation: the old refresh token is invalidated, the session id stays the same.
    new_refresh = new_opaque_token()
    session.refresh_token_hash = hash_token(new_refresh)
    session.last_used_at = utcnow()
    access, access_exp = create_access_token(user.id, session.id)
    db.commit()
    return TokenPair(access_token=access, refresh_token=new_refresh, access_token_expires_at=access_exp)


def revoke_session(db: Session, user_id: uuid.UUID, session_id: uuid.UUID) -> None:
    session = db.scalar(select(AuthSession).where(AuthSession.id == session_id, AuthSession.user_id == user_id))
    if session is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Session introuvable")
    session.revoked_at = utcnow()
    db.commit()


def revoke_all_sessions(db: Session, user_id: uuid.UUID, except_id: uuid.UUID | None = None) -> None:
    stmt = (
        update(AuthSession)
        .where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
        .values(revoked_at=utcnow())
    )
    if except_id:
        stmt = stmt.where(AuthSession.id != except_id)
    db.execute(stmt)
    db.commit()


def forgot_password(db: Session, email: str) -> str | None:
    """Always behaves the same for unknown emails. Returns the token (for tests only)."""
    user = db.scalar(select(User).where(User.email == _normalise_email(email)))
    if user is None or not user.is_active:
        return None
    token = new_opaque_token()
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=utcnow() + timedelta(minutes=get_settings().password_reset_ttl_minutes),
        )
    )
    db.commit()
    email_service.send_password_reset(user.email, token)
    return token


def reset_password(db: Session, token: str, new_password: str) -> None:
    record = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_token(token)))
    if record is None or record.used_at is not None or as_aware(record.expires_at) <= utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Lien de réinitialisation invalide ou expiré")
    user = db.get(User, record.user_id)
    assert user is not None
    user.password_hash = hash_password(new_password)
    user.failed_login_count = 0
    user.locked_until = None
    record.used_at = utcnow()
    db.commit()
    revoke_all_sessions(db, user.id)


def change_password(db: Session, user: User, current: str, new: str, session_id: uuid.UUID) -> None:
    if not verify_password(current, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Mot de passe actuel incorrect")
    user.password_hash = hash_password(new)
    db.commit()
    revoke_all_sessions(db, user.id, except_id=session_id)


def delete_account(db: Session, user: User, password: str) -> None:
    if not verify_password(password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Mot de passe incorrect")
    # ON DELETE CASCADE removes every row owned by the user (mood, sleep, journal, …).
    db.delete(user)
    db.commit()


# ---------------- Email verification ----------------

MAX_CODE_ATTEMPTS = 5
INVALID_CODE = HTTPException(status.HTTP_400_BAD_REQUEST, "Code invalide ou expiré. Demande un nouveau code.")


def send_verification_code(db: Session, user: User) -> str | None:
    """Invalidates previous codes and emails a new 6-digit code. Returns it (tests/dev only)."""
    if user.email_verified:
        return None
    db.execute(
        update(EmailVerificationCode)
        .where(EmailVerificationCode.user_id == user.id, EmailVerificationCode.used_at.is_(None))
        .values(used_at=utcnow())
    )
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        EmailVerificationCode(
            user_id=user.id,
            code_hash=hash_token(f"{user.id}:{code}"),
            expires_at=utcnow() + timedelta(minutes=email_service.VERIFICATION_TTL_MINUTES),
        )
    )
    db.commit()
    email_service.send_verification_code(user.email, code)
    return code


def confirm_email(db: Session, user: User, code: str) -> None:
    if user.email_verified:
        return
    record = db.scalar(
        select(EmailVerificationCode)
        .where(EmailVerificationCode.user_id == user.id, EmailVerificationCode.used_at.is_(None))
        .order_by(EmailVerificationCode.created_at.desc())
        .limit(1)
    )
    if record is None or as_aware(record.expires_at) <= utcnow() or record.attempts >= MAX_CODE_ATTEMPTS:
        raise INVALID_CODE
    if not secrets.compare_digest(record.code_hash, hash_token(f"{user.id}:{code}")):
        record.attempts += 1
        if record.attempts >= MAX_CODE_ATTEMPTS:
            record.used_at = utcnow()  # burn the code after too many attempts
        db.commit()
        raise INVALID_CODE
    record.used_at = utcnow()
    user.email_verified = True
    db.commit()

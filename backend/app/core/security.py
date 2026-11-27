"""Password hashing, JWT access tokens, opaque refresh/reset tokens, field encryption."""

import base64
import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.fernet import Fernet, InvalidToken, MultiFernet

from app.core.config import get_settings

_hasher = PasswordHasher()  # Argon2id with library defaults (OWASP-compliant)


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def utcnow() -> datetime:
    return datetime.now(UTC)


def create_access_token(user_id: uuid.UUID, session_id: uuid.UUID) -> tuple[str, datetime]:
    settings = get_settings()
    expires = utcnow() + timedelta(minutes=settings.access_token_ttl_minutes)
    payload = {
        "sub": str(user_id),
        "sid": str(session_id),
        "type": "access",
        "iat": int(utcnow().timestamp()),
        "exp": int(expires.timestamp()),
        "jti": secrets.token_hex(8),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm), expires


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
    if payload.get("type") != "access":
        raise jwt.InvalidTokenError("wrong token type")
    return payload


def new_opaque_token() -> str:
    """High-entropy token returned to the client; only its hash is stored."""
    return secrets.token_urlsafe(48)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


# ---------- Field-level encryption for sensitive free text ----------

_fernet: MultiFernet | None = None


def _get_fernet() -> MultiFernet:
    """DATA_ENCRYPTION_KEY may hold several comma-separated keys: the first one encrypts,
    all of them can decrypt. This enables key rotation (see app/maintenance.py)."""
    global _fernet
    if _fernet is None:
        settings = get_settings()
        keys = [k.strip() for k in settings.data_encryption_key.split(",") if k.strip()]
        if not keys:
            # Development fallback: derive a key from SECRET_KEY. Production requires an explicit key.
            keys = [base64.urlsafe_b64encode(hashlib.sha256(settings.secret_key.encode()).digest()).decode()]
        _fernet = MultiFernet([Fernet(k.encode()) for k in keys])
    return _fernet


def reset_encryption_cache() -> None:
    """Reload keys from settings (after a configuration change, and in tests)."""
    global _fernet
    _fernet = None


def encrypt_text(value: str) -> str:
    return _get_fernet().encrypt(value.encode()).decode()


def decrypt_text(value: str) -> str:
    try:
        return _get_fernet().decrypt(value.encode()).decode()
    except InvalidToken as exc:  # pragma: no cover - indicates key misconfiguration
        raise ValueError("Unable to decrypt field: check DATA_ENCRYPTION_KEY") from exc


def reencrypt_text(value: str) -> str:
    """Re-encrypt a ciphertext (made with any configured key) under the primary key."""
    return _get_fernet().rotate(value.encode()).decode()

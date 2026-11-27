import uuid
from dataclasses import dataclass
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token, utcnow
from app.db.session import get_db
from app.models import AuthSession, User
from app.services.timeutils import as_aware

bearer = HTTPBearer(auto_error=False)

DB = Annotated[Session, Depends(get_db)]

UNAUTHORIZED = HTTPException(
    status.HTTP_401_UNAUTHORIZED, "Authentification requise", headers={"WWW-Authenticate": "Bearer"}
)


@dataclass
class AuthContext:
    user: User
    session_id: uuid.UUID


def get_auth(db: DB, creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> AuthContext:
    if creds is None:
        raise UNAUTHORIZED
    try:
        payload = decode_access_token(creds.credentials)
        user_id = uuid.UUID(payload["sub"])
        session_id = uuid.UUID(payload["sid"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise UNAUTHORIZED from None
    # The session must still be live: logout / password change revoke access immediately.
    session = db.scalar(select(AuthSession).where(AuthSession.id == session_id, AuthSession.user_id == user_id))
    if session is None or session.revoked_at is not None or as_aware(session.expires_at) <= utcnow():
        raise UNAUTHORIZED
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise UNAUTHORIZED
    return AuthContext(user=user, session_id=session_id)


Auth = Annotated[AuthContext, Depends(get_auth)]


def get_current_user(auth: Auth) -> User:
    return auth.user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Réservé aux administrateurs")
    return user


AdminUser = Annotated[User, Depends(require_admin)]

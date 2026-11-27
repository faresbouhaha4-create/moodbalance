import uuid

from fastapi import APIRouter, status
from sqlalchemy import select

from app.api.deps import DB, Auth, CurrentUser
from app.models import AuthSession, ConsentRecord, NotificationPreferences, UserPreferences
from app.schemas.auth import CONSENT_VERSION, DeleteAccountIn, MessageOut, SessionOut
from app.schemas.user import (
    ConsentOut,
    ConsentUpdate,
    NotificationPrefsOut,
    NotificationPrefsUpdate,
    PreferencesOut,
    PreferencesUpdate,
    UserOut,
    UserUpdate,
)
from app.services import auth_service
from app.services.export_service import export_user_data

router = APIRouter(prefix="/me", tags=["account"])


@router.get("", response_model=UserOut)
def get_me(user: CurrentUser):
    return user


@router.patch("", response_model=UserOut)
def update_me(data: UserUpdate, user: CurrentUser, db: DB):
    if data.display_name:
        user.display_name = data.display_name.strip()
    db.commit()
    return user


@router.delete("", response_model=MessageOut)
def delete_me(data: DeleteAccountIn, user: CurrentUser, db: DB):
    """Permanently delete the account and every associated record (irreversible)."""
    auth_service.delete_account(db, user, data.password)
    return MessageOut(detail="Ton compte et toutes tes données ont été supprimés.")


@router.get("/export")
def export_me(user: CurrentUser, db: DB) -> dict:
    """Download every piece of data stored about the user (GDPR portability)."""
    return export_user_data(db, user)


def _prefs(db: DB, user) -> UserPreferences:
    prefs = db.scalar(select(UserPreferences).where(UserPreferences.user_id == user.id))
    if prefs is None:
        prefs = UserPreferences(user_id=user.id)
        db.add(prefs)
        db.commit()
    return prefs


@router.get("/preferences", response_model=PreferencesOut)
def get_preferences(user: CurrentUser, db: DB):
    return _prefs(db, user)


@router.patch("/preferences", response_model=PreferencesOut)
def update_preferences(data: PreferencesUpdate, user: CurrentUser, db: DB):
    prefs = _prefs(db, user)
    for key, value in data.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(prefs, key, value)
    db.commit()
    db.refresh(prefs)
    return prefs


def _notif(db: DB, user) -> NotificationPreferences:
    prefs = db.scalar(select(NotificationPreferences).where(NotificationPreferences.user_id == user.id))
    if prefs is None:
        prefs = NotificationPreferences(user_id=user.id)
        db.add(prefs)
        db.commit()
    return prefs


@router.get("/notification-preferences", response_model=NotificationPrefsOut)
def get_notification_prefs(user: CurrentUser, db: DB):
    return _notif(db, user)


@router.patch("/notification-preferences", response_model=NotificationPrefsOut)
def update_notification_prefs(data: NotificationPrefsUpdate, user: CurrentUser, db: DB):
    prefs = _notif(db, user)
    fields = data.model_dump(exclude_unset=True, exclude={"clear_pause"})
    for key, value in fields.items():
        setattr(prefs, key, value)
    if data.clear_pause:
        prefs.paused_until = None
    db.commit()
    db.refresh(prefs)
    return prefs


@router.get("/consents", response_model=list[ConsentOut])
def list_consents(user: CurrentUser, db: DB):
    return list(
        db.scalars(
            select(ConsentRecord).where(ConsentRecord.user_id == user.id).order_by(ConsentRecord.created_at.desc())
        )
    )


@router.post("/consents", response_model=ConsentOut, status_code=status.HTTP_201_CREATED)
def record_consent(data: ConsentUpdate, user: CurrentUser, db: DB):
    """Consents are append-only: each change is a new record."""
    record = ConsentRecord(
        user_id=user.id, consent_type=data.consent_type, version=CONSENT_VERSION, granted=data.granted
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/sessions", response_model=list[SessionOut])
def list_sessions(auth: Auth, db: DB):
    sessions = db.scalars(
        select(AuthSession)
        .where(AuthSession.user_id == auth.user.id, AuthSession.revoked_at.is_(None))
        .order_by(AuthSession.last_used_at.desc())
    )
    return [SessionOut.model_validate(s).model_copy(update={"current": s.id == auth.session_id}) for s in sessions]


@router.delete("/sessions/{session_id}", response_model=MessageOut)
def revoke_session(session_id: uuid.UUID, auth: Auth, db: DB):
    auth_service.revoke_session(db, auth.user.id, session_id)
    return MessageOut(detail="Session fermée")

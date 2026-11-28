"""Conversation flow of « Mon assistant ».

1. The user's message is saved (encrypted) before anything else, so nothing is lost.
2. The crisis check runs on it. On "crisis" the reply is the fixed safety text and the verified
   emergency numbers of the user's country — no model is called, nothing is improvised.
3. Otherwise the consented MoodBalance context (if any) and the recent history go to the
   active provider. A provider failure keeps the user's message and reports the error.
"""

import uuid
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import utcnow
from app.models import AssistantConversation, AssistantMessage, AssistantSettings, User, UserPreferences
from app.models.assistant import CONTEXT_SCOPES
from app.services.assistant import providers
from app.services.assistant.context import build_context
from app.services.assistant.prompts import SYSTEM_PROMPT, context_block
from app.services.assistant.safety import assess, crisis_reply
from app.services.safety import crisis_resources

HISTORY_TURNS = 30  # recent turns sent to the provider
TITLE_CHARS = 60


def get_settings_row(db: Session, user: User) -> AssistantSettings:
    row = db.scalar(select(AssistantSettings).where(AssistantSettings.user_id == user.id))
    if row is None:
        row = AssistantSettings(user_id=user.id, context_scopes=[])
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def update_scopes(db: Session, user: User, scopes: list[str]) -> AssistantSettings:
    row = get_settings_row(db, user)
    row.context_scopes = [s for s in CONTEXT_SCOPES if s in set(scopes)]
    row.consent_updated_at = utcnow()
    db.commit()
    db.refresh(row)
    return row


def get_conversation(db: Session, user: User, conversation_id: uuid.UUID) -> AssistantConversation:
    conv = db.get(AssistantConversation, conversation_id)
    if conv is None or conv.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation introuvable")
    return conv


def _resources(db: Session, user: User) -> dict:
    prefs = db.scalar(select(UserPreferences).where(UserPreferences.user_id == user.id))
    return crisis_resources(prefs.country if prefs else None)


def _check_rate(db: Session, user: User) -> None:
    hour_ago = utcnow() - timedelta(hours=1)
    count = db.scalar(
        select(func.count())
        .select_from(AssistantMessage)
        .join(AssistantConversation)
        .where(
            AssistantConversation.user_id == user.id,
            AssistantMessage.role == "user",
            AssistantMessage.created_at >= hour_ago,
        )
    )
    if (count or 0) >= get_settings().assistant_max_messages_per_hour:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Beaucoup de messages en peu de temps : fais une petite pause. "
            "Si tu as besoin d'aide maintenant, les numéros d'urgence restent accessibles.",
        )


def send_message(db: Session, user: User, conv: AssistantConversation, text: str) -> dict:
    _check_rate(db, user)
    now = utcnow()
    level = assess(text)
    user_msg = AssistantMessage(
        conversation_id=conv.id, role="user", content=text, safety_level=level, created_at=now
    )
    db.add(user_msg)
    if not conv.title:
        first_line = " ".join(text.split())
        conv.title = first_line[:TITLE_CHARS] + ("…" if len(first_line) > TITLE_CHARS else "")
    conv.last_message_at = now
    db.commit()

    resources = _resources(db, user) if level != "none" else None

    if level == "crisis":
        medical = resources["medical_emergency"] if resources else None
        reply = AssistantMessage(
            conversation_id=conv.id,
            created_at=utcnow(),
            role="assistant",
            content=crisis_reply(medical["name"] if medical else None, medical["phone"] if medical else None),
            provider="safety",
            safety_level="crisis",
        )
        db.add(reply)
        db.commit()
        return {"user_message": user_msg, "reply": reply, "safety": {"level": level, "resources": resources}}

    settings_row = get_settings_row(db, user)
    summary, used = build_context(db, user, settings_row.context_scopes)
    rows = list(
        db.scalars(
            select(AssistantMessage)
            .where(AssistantMessage.conversation_id == conv.id)
            .order_by(AssistantMessage.created_at.desc())
            .limit(HISTORY_TURNS)
        )
    )[::-1]
    history = [providers.Turn(m.role, m.content) for m in rows if m.provider != "safety" or m.role == "user"]
    try:
        out = providers.active_provider().reply(SYSTEM_PROMPT, context_block(summary), history)
    except providers.ProviderError as e:
        detail = (
            "L'assistant ne peut pas répondre à ce message. Si tu traverses un moment difficile, "
            "les ressources d'aide restent accessibles."
            if str(e) == "refusal"
            else f"{e}. Ton message est enregistré : tu peux réessayer."
        )
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail) from e

    reply = AssistantMessage(
        conversation_id=conv.id,
        created_at=utcnow(),  # explicit, sub-second: keeps question/answer order on every database
        role="assistant",
        content=out.text,
        provider=out.provider,
        model=out.model,
        safety_level=level,
        context_used=used,
        suggestions=out.suggestions,
    )
    db.add(reply)
    conv.last_message_at = utcnow()
    db.commit()
    return {"user_message": user_msg, "reply": reply, "safety": {"level": level, "resources": resources}}

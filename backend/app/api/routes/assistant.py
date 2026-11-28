"""« Mon assistant » — conversations privées de soutien émotionnel."""

import uuid

from fastapi import APIRouter, Query, Response, status
from sqlalchemy import select

from app.api.deps import DB, CurrentUser
from app.models import AssistantConversation, AssistantMessage
from app.schemas.assistant import (
    AssistantSettingsIn,
    AssistantSettingsOut,
    AssistantStatus,
    ConversationIn,
    ConversationOut,
    ConversationSummary,
    ExchangeOut,
    MessageIn,
)
from app.services.assistant import providers, service
from app.services.assistant.prompts import PROMPT_VERSION

router = APIRouter(prefix="/assistant", tags=["assistant"])

DEMO_DISCLAIMER = (
    "Mode démonstration : les réponses sont simulées par un script, elles ne viennent pas d'une "
    "intelligence artificielle. L'assistant ne remplace pas un professionnel de santé."
)
AI_DISCLAIMER = (
    "Les réponses sont générées par une intelligence artificielle. Elles peuvent se tromper et ne "
    "remplacent pas un professionnel de santé. Personne ne lit tes conversations."
)


@router.get("/status", response_model=AssistantStatus)
def get_status(user: CurrentUser):
    p = providers.active_provider()
    demo = p.name == "demo"
    return AssistantStatus(
        mode="demo" if demo else "ai",
        provider=p.name,
        disclaimer=DEMO_DISCLAIMER if demo else AI_DISCLAIMER,
        prompt_version=PROMPT_VERSION,
    )


@router.get("/settings", response_model=AssistantSettingsOut)
def get_settings(user: CurrentUser, db: DB):
    return service.get_settings_row(db, user)


@router.put("/settings", response_model=AssistantSettingsOut)
def put_settings(data: AssistantSettingsIn, user: CurrentUser, db: DB):
    """Explicit, per-category consent to share MoodBalance data with the assistant."""
    return service.update_scopes(db, user, list(data.context_scopes))


@router.get("/conversations", response_model=list[ConversationSummary])
def list_conversations(user: CurrentUser, db: DB, limit: int = Query(default=50, ge=1, le=200)):
    q = (
        select(AssistantConversation)
        .where(AssistantConversation.user_id == user.id)
        .order_by(AssistantConversation.last_message_at.desc().nulls_last(), AssistantConversation.created_at.desc())
        .limit(limit)
    )
    out = []
    for c in db.scalars(q):
        last = db.scalar(
            select(AssistantMessage)
            .where(AssistantMessage.conversation_id == c.id)
            .order_by(AssistantMessage.created_at.desc())
            .limit(1)
        )
        item = ConversationSummary.model_validate(c)
        item.preview = last.content[:120] if last else None
        out.append(item)
    return out


@router.post("/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(data: ConversationIn, user: CurrentUser, db: DB):
    conv = AssistantConversation(user_id=user.id, title=(data.title or "").strip() or None)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
def get_conversation(conversation_id: uuid.UUID, user: CurrentUser, db: DB):
    return service.get_conversation(db, user, conversation_id)


@router.patch("/conversations/{conversation_id}", response_model=ConversationOut)
def rename_conversation(conversation_id: uuid.UUID, data: ConversationIn, user: CurrentUser, db: DB):
    conv = service.get_conversation(db, user, conversation_id)
    conv.title = (data.title or "").strip() or None
    db.commit()
    db.refresh(conv)
    return conv


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: uuid.UUID, user: CurrentUser, db: DB):
    """Hard delete: the conversation and every message are erased, not archived."""
    db.delete(service.get_conversation(db, user, conversation_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/conversations/{conversation_id}/messages", response_model=ExchangeOut)
def send_message(conversation_id: uuid.UUID, data: MessageIn, user: CurrentUser, db: DB):
    conv = service.get_conversation(db, user, conversation_id)
    return service.send_message(db, user, conv, data.content.strip())

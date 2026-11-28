"""« Mon assistant » : conversations de soutien émotionnel.

Principes (docs/ASSISTANT.md) :
- Tout le texte (titres, messages) est chiffré au repos, comme le journal.
- Le contexte MoodBalance (humeur, sommeil, journal…) n'est jamais lu sans un consentement
  explicite, catégorie par catégorie, révocable à tout moment.
- Chaque réponse enregistre qui l'a produite (`provider`) : une réponse de démonstration
  n'est jamais présentée comme venant d'une IA.
"""

import uuid
from datetime import datetime

from sqlalchemy import JSON, CheckConstraint, DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, EncryptedText, Timestamps, UUIDPk

CONTEXT_SCOPES = ("mood", "sleep", "journal", "trends", "exercises")


class AssistantSettings(UUIDPk, Timestamps, Base):
    """Per-user choices. Empty `context_scopes` = the assistant sees only the conversation."""

    __tablename__ = "assistant_settings"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    context_scopes: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    # When the user last changed their consent (audit trail of the choice itself)
    consent_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AssistantConversation(UUIDPk, Timestamps, Base):
    __tablename__ = "assistant_conversations"
    __table_args__ = (Index("ix_assistant_conversations_user_last", "user_id", "last_message_at"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title: Mapped[str | None] = mapped_column(EncryptedText)
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    messages: Mapped[list["AssistantMessage"]] = relationship(
        back_populates="conversation",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="AssistantMessage.created_at",
    )


class AssistantMessage(UUIDPk, Timestamps, Base):
    __tablename__ = "assistant_messages"
    __table_args__ = (
        CheckConstraint("role IN ('user','assistant')", name="role_valid"),
        CheckConstraint("safety_level IN ('none','concern','crisis')", name="safety_level_valid"),
    )

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("assistant_conversations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    # Who wrote an assistant message: "demo", "safety" (fixed crisis text), or a model provider
    provider: Mapped[str | None] = mapped_column(String(32))
    model: Mapped[str | None] = mapped_column(String(64))
    # Result of the crisis check on the user's message this reply answers
    safety_level: Mapped[str] = mapped_column(String(16), default="none", nullable=False)
    # Context categories actually shared with the provider for this reply (transparency)
    context_used: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    # Exercises suggested in this reply (slugs of real exercises from the library)
    suggestions: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    conversation: Mapped[AssistantConversation] = relationship(back_populates="messages")

import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.tracking import UTCDateTime

Scope = Literal["mood", "sleep", "journal", "trends", "exercises"]


class AssistantStatus(BaseModel):
    mode: Literal["demo", "ai"]
    provider: str
    disclaimer: str
    prompt_version: str


class AssistantSettingsIn(BaseModel):
    context_scopes: list[Scope] = Field(default_factory=list, max_length=5)


class AssistantSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    context_scopes: list[str]
    consent_updated_at: UTCDateTime | None


class MessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    role: str
    content: str
    provider: str | None
    model: str | None
    safety_level: str
    context_used: list[str]
    suggestions: list[str]
    created_at: UTCDateTime


class ConversationIn(BaseModel):
    title: str | None = Field(default=None, max_length=120)


class ConversationSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str | None
    created_at: UTCDateTime
    last_message_at: UTCDateTime | None
    preview: str | None = None


class ConversationOut(ConversationSummary):
    messages: list[MessageOut]


class SafetyInfo(BaseModel):
    level: Literal["none", "concern", "crisis"]
    # Verified crisis resources for the user's country (same shape as /safety/crisis-resources)
    resources: dict | None = None


class ExchangeOut(BaseModel):
    user_message: MessageOut
    reply: MessageOut
    safety: SafetyInfo

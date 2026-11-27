import re
import uuid
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.tracking import UTCDateTime

Situation = Literal["self_harm_fear", "suicidal_thoughts", "may_act", "immediate_danger", "contact_trusted"]
Channel = Literal["sms", "email"]
_PHONE = re.compile(r"^\+[1-9]\d{6,14}$")  # E.164: an SMS provider needs the country code
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class ContactIn(BaseModel):
    kind: Literal["person", "professional"] = "person"
    name: str = Field(min_length=1, max_length=120)
    relationship_label: str | None = Field(default=None, max_length=80)
    phone: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=254)
    channels: list[Channel] = Field(min_length=1, max_length=2)
    priority: int = Field(default=1, ge=1, le=10)
    notify_simultaneously: bool = True

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        v = re.sub(r"[\s.\-()]", "", v)
        if not _PHONE.match(v):
            raise ValueError("Numéro au format international attendu, par exemple +216 20 123 456")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        v = v.strip().lower()
        if not _EMAIL.match(v):
            raise ValueError("Adresse email invalide")
        return v

    @model_validator(mode="after")
    def _coordinates(self):
        self.channels = sorted(set(self.channels))
        if "sms" in self.channels and not self.phone:
            raise ValueError("Un numéro est nécessaire pour prévenir par SMS")
        if "email" in self.channels and not self.email:
            raise ValueError("Une adresse email est nécessaire pour prévenir par email")
        return self


class ContactUpdate(BaseModel):
    relationship_label: str | None = Field(default=None, max_length=80)
    priority: int | None = Field(default=None, ge=1, le=10)
    notify_simultaneously: bool | None = None


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    kind: str
    name: str
    relationship_label: str | None
    phone: str | None
    email: str | None
    channels: list[str]
    priority: int
    notify_simultaneously: bool
    consent_status: str
    consent_channel: str | None
    consent_sent_at: UTCDateTime | None
    consent_at: UTCDateTime | None
    verified_channels: list[str]
    can_be_alerted: bool = False


class AlertIn(BaseModel):
    situation: Situation
    include_professional: bool = False
    # None = every accepted person notified simultaneously; [] = no person (e.g. only the doctor)
    contact_ids: list[uuid.UUID] | None = None
    location: str | None = Field(default=None, pattern=r"^-?\d{1,2}(\.\d{1,7})?,-?\d{1,3}(\.\d{1,7})?$")


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    recipient_label: str
    recipient_kind: str
    channel: str
    status: str
    attempts: int
    error: str | None
    acknowledged_at: UTCDateTime | None
    updated_at: UTCDateTime


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    situation: str
    include_professional: bool
    created_at: UTCDateTime
    resolved_at: UTCDateTime | None
    notifications: list[NotificationOut]
    # Always false: an alert reaches the user's own contacts, never the SAMU or any emergency service.
    emergency_services_notified: bool = False

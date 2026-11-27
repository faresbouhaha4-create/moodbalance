import uuid
from datetime import date, datetime, time
from zoneinfo import available_timezones

from pydantic import BaseModel, ConfigDict, Field, field_validator

CHECKIN_DIMENSIONS = {
    "energy",
    "irritability",
    "stress",
    "anxiety",
    "agitation",
    "motivation",
    "activity",
    "impulsivity",
}
HIDEABLE_METRICS = {"mood", "sleep"} | CHECKIN_DIMENSIONS


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: str
    display_name: str
    is_admin: bool
    email_verified: bool
    created_at: datetime


class UserUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)


class PreferencesOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    timezone: str
    locale: str
    mood_scale_labels: dict[str, str]
    custom_emotions: list[str]
    custom_factors: list[str]
    hidden_metrics: list[str]
    goals: list[str]
    reduce_motion: bool
    onboarding_completed: bool
    checkin_dimensions: list[str]
    country: str | None = None


class PreferencesUpdate(BaseModel):
    timezone: str | None = None
    locale: str | None = Field(default=None, max_length=16)
    mood_scale_labels: dict[str, str] | None = None
    custom_emotions: list[str] | None = Field(default=None, max_length=50)
    custom_factors: list[str] | None = Field(default=None, max_length=50)
    hidden_metrics: list[str] | None = None
    goals: list[str] | None = Field(default=None, max_length=10)
    reduce_motion: bool | None = None
    checkin_dimensions: list[str] | None = None
    country: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    onboarding_completed: bool | None = None

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str | None) -> str | None:
        if v is not None and v not in available_timezones() and v != "UTC":
            raise ValueError("Fuseau horaire inconnu")
        return v

    @field_validator("hidden_metrics")
    @classmethod
    def _metrics(cls, v: list[str] | None) -> list[str] | None:
        if v is not None and not set(v) <= HIDEABLE_METRICS:
            raise ValueError(f"Valeurs autorisées : {sorted(HIDEABLE_METRICS)}")
        return v

    @field_validator("checkin_dimensions")
    @classmethod
    def _dims(cls, v: list[str] | None) -> list[str] | None:
        if v is not None and not set(v) <= CHECKIN_DIMENSIONS:
            raise ValueError(f"Valeurs autorisées : {sorted(CHECKIN_DIMENSIONS)}")
        return None if v is None else list(dict.fromkeys(v))

    @field_validator("mood_scale_labels")
    @classmethod
    def _labels(cls, v: dict[str, str] | None) -> dict[str, str] | None:
        if v is None:
            return v
        for k, label in v.items():
            if not k.isdigit() or not 0 <= int(k) <= 10 or len(label) > 32:
                raise ValueError("Les libellés doivent correspondre aux niveaux 0 à 10 (32 car. max)")
        return v

    @field_validator("custom_emotions", "custom_factors", "goals")
    @classmethod
    def _short_items(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return v
        cleaned = [s.strip() for s in v if s.strip()]
        if any(len(s) > 48 for s in cleaned):
            raise ValueError("48 caractères maximum par élément")
        return list(dict.fromkeys(cleaned))


class NotificationPrefsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    enabled: bool
    paused_until: date | None
    quiet_hours_start: time | None
    quiet_hours_end: time | None


class NotificationPrefsUpdate(BaseModel):
    enabled: bool | None = None
    paused_until: date | None = None
    quiet_hours_start: time | None = None
    quiet_hours_end: time | None = None
    clear_pause: bool = False


class ConsentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    consent_type: str
    version: str
    granted: bool
    created_at: datetime


class ConsentUpdate(BaseModel):
    consent_type: str = Field(pattern=r"^[a-z_]{3,64}$")
    granted: bool

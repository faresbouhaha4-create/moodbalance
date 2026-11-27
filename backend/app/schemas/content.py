import uuid
from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator

from app.schemas.tracking import UTCDateTime

ReminderKind = Literal["mood_checkin", "sleep", "journal", "relaxation", "routine"]
ExerciseCategory = Literal["breathing", "meditation", "mindfulness", "grounding", "relaxation", "sleep"]
ResourceCategory = Literal[
    "understanding_cyclothymia",
    "mood_awareness",
    "emotional_wellbeing",
    "sleep_mental_wellness",
    "healthy_habits",
    "stress_management",
    "healthcare_communication",
]
ReportSection = Literal["mood", "sleep", "trends", "entries_summary", "factors"]


# ---------------- Reminders ----------------


class ReminderBase(BaseModel):
    kind: ReminderKind
    title: str = Field(min_length=1, max_length=80)
    message: str | None = Field(default=None, max_length=200)
    time_of_day: time
    days_of_week: list[int] = Field(default_factory=lambda: [1, 2, 3, 4, 5, 6, 7])
    enabled: bool = True
    paused_until: date | None = None

    @field_validator("days_of_week")
    @classmethod
    def _days(cls, v: list[int]) -> list[int]:
        if not v or any(d < 1 or d > 7 for d in v):
            raise ValueError("Jours ISO attendus : 1 (lundi) à 7 (dimanche)")
        return sorted(set(v))


class ReminderCreate(ReminderBase):
    pass


class ReminderUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=80)
    message: str | None = Field(default=None, max_length=200)
    time_of_day: time | None = None
    days_of_week: list[int] | None = None
    enabled: bool | None = None
    paused_until: date | None = None
    clear_pause: bool = False

    @field_validator("days_of_week")
    @classmethod
    def _days(cls, v: list[int] | None) -> list[int] | None:
        if v is None:
            return v
        if not v or any(d < 1 or d > 7 for d in v):
            raise ValueError("Jours ISO attendus : 1 (lundi) à 7 (dimanche)")
        return sorted(set(v))


class ReminderOut(ReminderBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    created_at: UTCDateTime
    updated_at: UTCDateTime


class UpcomingReminder(BaseModel):
    reminder: ReminderOut
    next_at: datetime


# ---------------- Wellness ----------------


class ExerciseStep(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    seconds: int | None = Field(default=None, ge=1, le=3600)


class BreathingPattern(BaseModel):
    inhale: int = Field(ge=1, le=20)
    hold: int = Field(default=0, ge=0, le=20)
    exhale: int = Field(ge=1, le=20)
    hold_after: int = Field(default=0, ge=0, le=20)


class ExerciseBase(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]{3,80}$")
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1, max_length=2000)
    category: ExerciseCategory
    duration_minutes: int = Field(ge=1, le=120)
    steps: list[ExerciseStep] = Field(min_length=1, max_length=40)
    breathing_pattern: BreathingPattern | None = None
    is_published: bool = True
    sort_order: int = 0


class ExerciseCreate(ExerciseBase):
    pass


class ExerciseOut(ExerciseBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    completed_count: int = 0
    last_completed_at: UTCDateTime | None = None


class CompletionIn(BaseModel):
    duration_seconds: int | None = Field(default=None, ge=0, le=7200)


class WellnessProgress(BaseModel):
    total_sessions: int
    total_minutes: int
    sessions_last_7_days: int
    favourite_category: str | None


# ---------------- Resources ----------------


class Source(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    url: HttpUrl


class ResourceBase(BaseModel):
    slug: str = Field(pattern=r"^[a-z0-9-]{3,120}$")
    title: str = Field(min_length=1, max_length=160)
    summary: str = Field(min_length=1, max_length=400)
    body: str = Field(min_length=1, max_length=50000)
    category: ResourceCategory
    reading_minutes: int = Field(default=3, ge=1, le=60)
    sources: list[Source] = Field(default_factory=list)
    review_status: Literal["draft", "pending_review", "approved"] = "draft"
    reviewed_by: str | None = Field(default=None, max_length=160)
    is_published: bool = False


class ResourceCreate(ResourceBase):
    pass


class ResourceUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    summary: str | None = Field(default=None, min_length=1, max_length=400)
    body: str | None = Field(default=None, min_length=1, max_length=50000)
    category: ResourceCategory | None = None
    reading_minutes: int | None = Field(default=None, ge=1, le=60)
    sources: list[Source] | None = None
    review_status: Literal["draft", "pending_review", "approved"] | None = None
    reviewed_by: str | None = Field(default=None, max_length=160)
    is_published: bool | None = None


class ResourceSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    slug: str
    title: str
    summary: str
    category: str
    reading_minutes: int
    review_status: str
    saved: bool = False


class ResourceOut(ResourceSummaryOut):
    body: str
    sources: list[Source]
    reviewed_by: str | None
    reviewed_at: UTCDateTime | None
    is_published: bool
    updated_at: UTCDateTime


# ---------------- Reports ----------------


class ReportRequest(BaseModel):
    start: date
    end: date
    sections: list[ReportSection] = Field(min_length=1)
    include_notes: bool = False  # private notes are excluded unless explicitly opted in

    @field_validator("end")
    @classmethod
    def _range(cls, v: date, info) -> date:
        start = info.data.get("start")
        if start and v < start:
            raise ValueError("La date de fin doit être après la date de début")
        if start and (v - start).days > 366:
            raise ValueError("La période maximale est d'un an")
        return v


class ReportExportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    period_start: date
    period_end: date
    sections: list[str]
    file_size_bytes: int | None
    created_at: UTCDateTime

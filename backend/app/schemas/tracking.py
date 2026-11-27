import uuid
from datetime import UTC, date, datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator, model_validator

# Output datetimes are always timezone-aware UTC (SQLite returns naive values).
UTCDateTime = Annotated[datetime, AfterValidator(lambda v: v if v.tzinfo else v.replace(tzinfo=UTC))]

Level = Field(ge=0, le=10)


def _clean_list(v: list[str]) -> list[str]:
    cleaned = [s.strip() for s in v if s and s.strip()]
    if any(len(s) > 48 for s in cleaned):
        raise ValueError("48 caractères maximum par élément")
    return list(dict.fromkeys(cleaned))


# ---------------- Mood ----------------


class EmotionIn(BaseModel):
    name: str = Field(min_length=1, max_length=48)
    intensity: int | None = Field(default=None, ge=1, le=5)


class EmotionOut(EmotionIn):
    model_config = ConfigDict(from_attributes=True)


class MoodEntryBase(BaseModel):
    mood: int = Field(ge=0, le=10)
    energy: int | None = Field(default=None, ge=0, le=10)
    irritability: int | None = Field(default=None, ge=0, le=10)
    stress: int | None = Field(default=None, ge=0, le=10)
    anxiety: int | None = Field(default=None, ge=0, le=10)
    agitation: int | None = Field(default=None, ge=0, le=10)
    motivation: int | None = Field(default=None, ge=0, le=10)
    activity: int | None = Field(default=None, ge=0, le=10)
    impulsivity: int | None = Field(default=None, ge=0, le=10)
    factors: list[str] = Field(default_factory=list, max_length=20)
    note: str | None = Field(default=None, max_length=2000)
    emotions: list[EmotionIn] = Field(default_factory=list, max_length=12)

    _factors = field_validator("factors")(_clean_list)


class MoodEntryCreate(MoodEntryBase):
    recorded_at: datetime | None = None  # defaults to now

    @field_validator("recorded_at")
    @classmethod
    def _aware(cls, v: datetime | None) -> datetime | None:
        if v is not None and v.tzinfo is None:
            raise ValueError("recorded_at doit inclure un fuseau horaire (ISO 8601)")
        return v


class MoodEntryUpdate(BaseModel):
    mood: int | None = Field(default=None, ge=0, le=10)
    energy: int | None = Field(default=None, ge=0, le=10)
    irritability: int | None = Field(default=None, ge=0, le=10)
    stress: int | None = Field(default=None, ge=0, le=10)
    anxiety: int | None = Field(default=None, ge=0, le=10)
    agitation: int | None = Field(default=None, ge=0, le=10)
    motivation: int | None = Field(default=None, ge=0, le=10)
    activity: int | None = Field(default=None, ge=0, le=10)
    impulsivity: int | None = Field(default=None, ge=0, le=10)
    factors: list[str] | None = Field(default=None, max_length=20)
    note: str | None = Field(default=None, max_length=2000)
    emotions: list[EmotionIn] | None = Field(default=None, max_length=12)


class MoodEntryOut(MoodEntryBase):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    recorded_at: UTCDateTime
    local_date: date
    emotions: list[EmotionOut]
    created_at: UTCDateTime
    updated_at: UTCDateTime


# ---------------- Sleep ----------------


class SleepRecordBase(BaseModel):
    bedtime: datetime
    wake_time: datetime
    quality: int | None = Field(default=None, ge=1, le=5)
    awakenings: int = Field(default=0, ge=0, le=50)
    comment: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _check(self):
        if self.bedtime.tzinfo is None or self.wake_time.tzinfo is None:
            raise ValueError("Les heures doivent inclure un fuseau horaire (ISO 8601)")
        span = (self.wake_time - self.bedtime).total_seconds() / 3600
        if span <= 0:
            raise ValueError("L'heure du réveil doit être après l'heure du coucher")
        if span > 24:
            raise ValueError("Une période de sommeil ne peut pas dépasser 24 heures")
        return self


class SleepRecordCreate(SleepRecordBase):
    pass


class SleepRecordUpdate(SleepRecordBase):
    pass


class SleepRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    bedtime: UTCDateTime
    wake_time: UTCDateTime
    quality: int | None
    awakenings: int
    comment: str | None
    sleep_date: date
    duration_minutes: int
    source: str
    created_at: UTCDateTime


class SleepStats(BaseModel):
    period: str
    start: date
    end: date
    nights_recorded: int
    average_duration_minutes: float | None
    average_quality: float | None
    average_awakenings: float | None
    shortest_minutes: int | None
    longest_minutes: int | None
    bedtime_variability_minutes: float | None
    daily: list[dict]


# ---------------- Journal ----------------


class TagOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    color: str | None


class TagCreate(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")


class JournalEntryBase(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    content: str = Field(min_length=1, max_length=20000)
    entry_date: date | None = None
    emotions: list[str] = Field(default_factory=list, max_length=12)
    tags: list[str] = Field(default_factory=list, max_length=15)
    mood_entry_id: uuid.UUID | None = None

    _emotions = field_validator("emotions", "tags")(_clean_list)


class JournalEntryCreate(JournalEntryBase):
    pass


class JournalEntryUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    content: str | None = Field(default=None, min_length=1, max_length=20000)
    entry_date: date | None = None
    emotions: list[str] | None = Field(default=None, max_length=12)
    tags: list[str] | None = Field(default=None, max_length=15)
    mood_entry_id: uuid.UUID | None = None
    unlink_mood: bool = False


class JournalEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str | None
    content: str
    entry_date: date
    emotions: list[str]
    tags: list[TagOut]
    mood_entry_id: uuid.UUID | None
    created_at: UTCDateTime
    updated_at: UTCDateTime


class Page[T](BaseModel):
    items: list[T]
    total: int
    limit: int
    offset: int

"""Reminders, wellness exercises, educational resources and report exports."""

import uuid
from datetime import date, datetime, time

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, Timestamps, UUIDPk


class Reminder(UUIDPk, Timestamps, Base):
    __tablename__ = "reminders"
    __table_args__ = (
        CheckConstraint("kind IN ('mood_checkin','sleep','journal','relaxation','routine')", name="kind_valid"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(80), nullable=False)
    message: Mapped[str | None] = mapped_column(String(200))
    time_of_day: Mapped[time] = mapped_column(Time, nullable=False)
    # ISO weekdays 1 (Mon) … 7 (Sun). All 7 = daily.
    days_of_week: Mapped[list] = mapped_column(JSON, default=lambda: [1, 2, 3, 4, 5, 6, 7])
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    paused_until: Mapped[date | None] = mapped_column(Date)


class WellnessExercise(UUIDPk, Timestamps, Base):
    __tablename__ = "wellness_exercises"

    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    # [{"text": "...", "seconds": 30}, ...]
    steps: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    # Optional breathing rhythm in seconds: {"inhale": 4, "hold": 4, "exhale": 6, "hold_after": 0}
    breathing_pattern: Mapped[dict | None] = mapped_column(JSON)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ExerciseCompletion(UUIDPk, Timestamps, Base):
    __tablename__ = "exercise_completions"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    exercise_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("wellness_exercises.id", ondelete="CASCADE"), index=True, nullable=False
    )
    completed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_seconds: Mapped[int | None] = mapped_column(Integer)


class EducationalResource(UUIDPk, Timestamps, Base):
    __tablename__ = "educational_resources"
    __table_args__ = (
        CheckConstraint("review_status IN ('draft','pending_review','approved')", name="review_status_valid"),
    )

    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    summary: Mapped[str] = mapped_column(String(400), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)  # Markdown-lite (paragraphs, ## headings, - lists)
    category: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    reading_minutes: Mapped[int] = mapped_column(SmallInteger, default=3, nullable=False)
    # [{"title": "...", "url": "https://..."}]
    sources: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    review_status: Mapped[str] = mapped_column(String(24), default="draft", nullable=False)
    reviewed_by: Mapped[str | None] = mapped_column(String(160))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class SavedResource(UUIDPk, Timestamps, Base):
    __tablename__ = "saved_resources"
    __table_args__ = (UniqueConstraint("user_id", "resource_id"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    resource_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("educational_resources.id", ondelete="CASCADE"), nullable=False
    )


class ReportExport(UUIDPk, Timestamps, Base):
    """Metadata only: generated PDFs are streamed to the user and never stored server-side."""

    __tablename__ = "report_exports"

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    sections: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    file_size_bytes: Mapped[int | None] = mapped_column(Integer)

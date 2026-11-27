"""Mood, sleep and journal — the user's private tracking data."""

import uuid
from datetime import date, datetime

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Table,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, EncryptedText, Timestamps, UUIDPk


class MoodEntry(UUIDPk, Timestamps, Base):
    __tablename__ = "mood_entries"
    __table_args__ = (
        CheckConstraint("mood BETWEEN 0 AND 10", name="mood_range"),
        CheckConstraint("energy IS NULL OR energy BETWEEN 0 AND 10", name="energy_range"),
        CheckConstraint("irritability IS NULL OR irritability BETWEEN 0 AND 10", name="irritability_range"),
        CheckConstraint("stress IS NULL OR stress BETWEEN 0 AND 10", name="stress_range"),
        CheckConstraint("anxiety IS NULL OR anxiety BETWEEN 0 AND 10", name="anxiety_range"),
        CheckConstraint("agitation IS NULL OR agitation BETWEEN 0 AND 10", name="agitation_range"),
        CheckConstraint("motivation IS NULL OR motivation BETWEEN 0 AND 10", name="motivation_range"),
        CheckConstraint("activity IS NULL OR activity BETWEEN 0 AND 10", name="activity_range"),
        CheckConstraint("impulsivity IS NULL OR impulsivity BETWEEN 0 AND 10", name="impulsivity_range"),
        Index("ix_mood_entries_user_recorded", "user_id", "recorded_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Local calendar day in the user's timezone at time of recording (for daily aggregation)
    local_date: Mapped[date] = mapped_column(Date, nullable=False)
    mood: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    energy: Mapped[int | None] = mapped_column(SmallInteger)
    irritability: Mapped[int | None] = mapped_column(SmallInteger)
    stress: Mapped[int | None] = mapped_column(SmallInteger)
    # Bipolar-specific optional dimensions (0–10), shown only if the user enables them
    anxiety: Mapped[int | None] = mapped_column(SmallInteger)
    agitation: Mapped[int | None] = mapped_column(SmallInteger)
    motivation: Mapped[int | None] = mapped_column(SmallInteger)
    activity: Mapped[int | None] = mapped_column(SmallInteger)
    impulsivity: Mapped[int | None] = mapped_column(SmallInteger)
    factors: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    note: Mapped[str | None] = mapped_column(EncryptedText)

    emotions: Mapped[list["MoodEmotion"]] = relationship(
        back_populates="entry", cascade="all, delete-orphan", passive_deletes=True, lazy="selectin"
    )


class MoodEmotion(UUIDPk, Base):
    __tablename__ = "mood_emotions"
    __table_args__ = (
        UniqueConstraint("mood_entry_id", "name"),
        CheckConstraint("intensity IS NULL OR intensity BETWEEN 1 AND 5", name="intensity_range"),
    )

    mood_entry_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("mood_entries.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(48), nullable=False)
    intensity: Mapped[int | None] = mapped_column(SmallInteger)

    entry: Mapped[MoodEntry] = relationship(back_populates="emotions")


class SleepRecord(UUIDPk, Timestamps, Base):
    __tablename__ = "sleep_records"
    __table_args__ = (
        CheckConstraint("wake_time > bedtime", name="wake_after_bed"),
        CheckConstraint("quality IS NULL OR quality BETWEEN 1 AND 5", name="quality_range"),
        CheckConstraint("awakenings >= 0", name="awakenings_positive"),
        Index("ix_sleep_records_user_date", "user_id", "sleep_date"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    bedtime: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    wake_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Local date of waking up (the "night of" convention used across analytics)
    sleep_date: Mapped[date] = mapped_column(Date, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    quality: Mapped[int | None] = mapped_column(SmallInteger)
    awakenings: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)
    comment: Mapped[str | None] = mapped_column(EncryptedText)
    source: Mapped[str] = mapped_column(String(32), default="manual", nullable=False)


journal_entry_tags = Table(
    "journal_entry_tags",
    Base.metadata,
    Column(
        "journal_entry_id",
        ForeignKey("journal_entries.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column("tag_id", ForeignKey("journal_tags.id", ondelete="CASCADE"), primary_key=True),
)


class JournalTag(UUIDPk, Timestamps, Base):
    __tablename__ = "journal_tags"
    __table_args__ = (UniqueConstraint("user_id", "name"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(40), nullable=False)
    color: Mapped[str | None] = mapped_column(String(16))


class JournalEntry(UUIDPk, Timestamps, Base):
    """Strictly private. Title and content are encrypted at rest and never logged."""

    __tablename__ = "journal_entries"
    __table_args__ = (Index("ix_journal_entries_user_date", "user_id", "entry_date"),)

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    mood_entry_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("mood_entries.id", ondelete="SET NULL"), index=True
    )
    entry_date: Mapped[date] = mapped_column(Date, nullable=False)
    title: Mapped[str | None] = mapped_column(EncryptedText)
    content: Mapped[str] = mapped_column(EncryptedText, nullable=False)
    emotions: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    tags: Mapped[list[JournalTag]] = relationship(
        secondary=journal_entry_tags, lazy="selectin", order_by="JournalTag.name"
    )

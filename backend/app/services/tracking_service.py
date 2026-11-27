"""Business logic for mood, sleep and journal entries."""

from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models import JournalEntry, MoodEmotion, MoodEntry, SleepRecord, User
from app.repositories.tracking import (
    JournalRepository,
    MoodRepository,
    SleepRepository,
    TagRepository,
)
from app.schemas.tracking import (
    JournalEntryCreate,
    JournalEntryUpdate,
    MoodEntryCreate,
    MoodEntryUpdate,
    SleepRecordCreate,
    SleepRecordUpdate,
)
from app.services.timeutils import local_date_of, today_for, user_zone

# ---------------- Mood ----------------


class MoodService:
    def __init__(self, db: Session, user: User):
        self.db, self.user = db, user
        self.repo = MoodRepository(db, user.id)

    def create(self, data: MoodEntryCreate) -> MoodEntry:
        recorded = data.recorded_at or utcnow()
        if recorded > utcnow():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "La date ne peut pas être dans le futur")
        entry = MoodEntry(
            user_id=self.user.id,
            recorded_at=recorded,
            local_date=local_date_of(recorded, user_zone(self.db, self.user)),
            mood=data.mood,
            energy=data.energy,
            irritability=data.irritability,
            stress=data.stress,
            anxiety=data.anxiety,
            agitation=data.agitation,
            motivation=data.motivation,
            activity=data.activity,
            impulsivity=data.impulsivity,
            factors=data.factors,
            note=data.note,
            emotions=[MoodEmotion(name=e.name.strip(), intensity=e.intensity) for e in _dedupe(data.emotions)],
        )
        return self.repo.add(entry)

    def update(self, entry: MoodEntry, data: MoodEntryUpdate) -> MoodEntry:
        fields = data.model_dump(exclude_unset=True, exclude={"emotions"})
        for key, value in fields.items():
            if key == "mood" and value is None:
                continue
            setattr(entry, key, value)
        if data.emotions is not None:
            entry.emotions.clear()
            self.db.flush()
            entry.emotions.extend(
                MoodEmotion(name=e.name.strip(), intensity=e.intensity) for e in _dedupe(data.emotions)
            )
        return self.repo.save(entry)


def _dedupe(emotions):
    seen, out = set(), []
    for e in emotions:
        key = e.name.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append(e)
    return out


# ---------------- Sleep ----------------


class SleepService:
    def __init__(self, db: Session, user: User):
        self.db, self.user = db, user
        self.repo = SleepRepository(db, user.id)

    def _apply(self, record: SleepRecord, data: SleepRecordCreate | SleepRecordUpdate) -> None:
        if data.wake_time > utcnow():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Le réveil ne peut pas être dans le futur")
        record.bedtime = data.bedtime
        record.wake_time = data.wake_time
        record.duration_minutes = round((data.wake_time - data.bedtime).total_seconds() / 60)
        record.sleep_date = local_date_of(data.wake_time, user_zone(self.db, self.user))
        record.quality = data.quality
        record.awakenings = data.awakenings
        record.comment = data.comment

    def create(self, data: SleepRecordCreate) -> SleepRecord:
        record = SleepRecord(user_id=self.user.id)
        self._apply(record, data)
        return self.repo.add(record)

    def update(self, record: SleepRecord, data: SleepRecordUpdate) -> SleepRecord:
        self._apply(record, data)
        return self.repo.save(record)


# ---------------- Journal ----------------


class JournalService:
    def __init__(self, db: Session, user: User):
        self.db, self.user = db, user
        self.repo = JournalRepository(db, user.id)
        self.tags = TagRepository(db, user.id)

    def _check_mood_link(self, mood_entry_id) -> None:
        if mood_entry_id is not None:
            MoodRepository(self.db, self.user.id).get(mood_entry_id)  # 404 if not owned

    def create(self, data: JournalEntryCreate) -> JournalEntry:
        self._check_mood_link(data.mood_entry_id)
        entry = JournalEntry(
            user_id=self.user.id,
            title=(data.title or "").strip() or None,
            content=data.content,
            entry_date=data.entry_date or today_for(user_zone(self.db, self.user)),
            emotions=data.emotions,
            mood_entry_id=data.mood_entry_id,
            tags=self.tags.get_or_create(data.tags),
        )
        return self.repo.add(entry)

    def update(self, entry: JournalEntry, data: JournalEntryUpdate) -> JournalEntry:
        if data.title is not None:
            entry.title = data.title.strip() or None
        if data.content is not None:
            entry.content = data.content
        if data.entry_date is not None:
            entry.entry_date = data.entry_date
        if data.emotions is not None:
            entry.emotions = [e.strip() for e in data.emotions if e.strip()]
        if data.tags is not None:
            entry.tags = self.tags.get_or_create([t.strip() for t in data.tags if t.strip()])
        if data.unlink_mood:
            entry.mood_entry_id = None
        elif data.mood_entry_id is not None:
            self._check_mood_link(data.mood_entry_id)
            entry.mood_entry_id = data.mood_entry_id
        return self.repo.save(entry)

    def search(
        self,
        q: str | None,
        tag: str | None,
        start: date | None,
        end: date | None,
        limit: int,
        offset: int,
    ) -> tuple[list[JournalEntry], int]:
        """Content is encrypted at rest, so text search runs on the decrypted rows of
        this user only (per-user volumes keep this cheap)."""
        entries = self.repo.all(self.repo.in_range(start, end))
        if tag:
            entries = [e for e in entries if any(t.name.lower() == tag.lower() for t in e.tags)]
        if q:
            needle = q.lower()
            entries = [
                e
                for e in entries
                if needle in (e.title or "").lower()
                or needle in e.content.lower()
                or any(needle in em.lower() for em in e.emotions)
            ]
        return entries[offset : offset + limit], len(entries)

from datetime import date

from sqlalchemy import Select, func, select

from app.models import (
    ExerciseCompletion,
    JournalEntry,
    JournalTag,
    MoodEntry,
    Reminder,
    ReportExport,
    SleepRecord,
)
from app.repositories.base import OwnedRepository


class MoodRepository(OwnedRepository[MoodEntry]):
    model = MoodEntry

    def in_range(self, start: date | None = None, end: date | None = None) -> Select:
        q = self.base_query()
        if start:
            q = q.where(MoodEntry.local_date >= start)
        if end:
            q = q.where(MoodEntry.local_date <= end)
        return q.order_by(MoodEntry.recorded_at.desc())


class SleepRepository(OwnedRepository[SleepRecord]):
    model = SleepRecord

    def in_range(self, start: date | None = None, end: date | None = None) -> Select:
        q = self.base_query()
        if start:
            q = q.where(SleepRecord.sleep_date >= start)
        if end:
            q = q.where(SleepRecord.sleep_date <= end)
        return q.order_by(SleepRecord.wake_time.desc())


class JournalRepository(OwnedRepository[JournalEntry]):
    model = JournalEntry

    def in_range(self, start: date | None = None, end: date | None = None) -> Select:
        q = self.base_query()
        if start:
            q = q.where(JournalEntry.entry_date >= start)
        if end:
            q = q.where(JournalEntry.entry_date <= end)
        return q.order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc())


class TagRepository(OwnedRepository[JournalTag]):
    model = JournalTag

    def get_or_create(self, names: list[str]) -> list[JournalTag]:
        if not names:
            return []
        existing = {
            t.name.lower(): t
            for t in self.db.scalars(
                self.base_query().where(func.lower(JournalTag.name).in_([n.lower() for n in names]))
            )
        }
        result = []
        for name in names:
            tag = existing.get(name.lower())
            if tag is None:
                tag = JournalTag(user_id=self.user_id, name=name)
                self.db.add(tag)
                existing[name.lower()] = tag
            result.append(tag)
        return result


class ReminderRepository(OwnedRepository[Reminder]):
    model = Reminder

    def ordered(self) -> Select:
        return self.base_query().order_by(Reminder.time_of_day)


class CompletionRepository(OwnedRepository[ExerciseCompletion]):
    model = ExerciseCompletion


class ReportExportRepository(OwnedRepository[ReportExport]):
    model = ReportExport

    def recent(self) -> Select:
        return self.base_query().order_by(ReportExport.created_at.desc()).limit(20)


def select_user_rows(model, user_id):
    return select(model).where(model.user_id == user_id)

import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, Query, Response, status

from app.api.deps import DB, CurrentUser
from app.repositories.tracking import JournalRepository, MoodRepository, SleepRepository, TagRepository
from app.schemas.tracking import (
    JournalEntryCreate,
    JournalEntryOut,
    JournalEntryUpdate,
    MoodEntryCreate,
    MoodEntryOut,
    MoodEntryUpdate,
    Page,
    SleepRecordCreate,
    SleepRecordOut,
    SleepRecordUpdate,
    SleepStats,
    TagCreate,
    TagOut,
)
from app.services.sleep_stats import sleep_stats
from app.services.tracking_service import JournalService, MoodService, SleepService

Limit = Query(default=50, ge=1, le=200)
Offset = Query(default=0, ge=0)

# ---------------- Mood ----------------

mood = APIRouter(prefix="/mood-entries", tags=["mood"])


@mood.get("", response_model=Page[MoodEntryOut])
def list_mood(
    user: CurrentUser,
    db: DB,
    start: date | None = None,
    end: date | None = None,
    limit: int = Limit,
    offset: int = Offset,
):
    repo = MoodRepository(db, user.id)
    items, total = repo.paginate(repo.in_range(start, end), limit, offset)
    return Page(items=items, total=total, limit=limit, offset=offset)


@mood.post("", response_model=MoodEntryOut, status_code=status.HTTP_201_CREATED)
def create_mood(data: MoodEntryCreate, user: CurrentUser, db: DB):
    return MoodService(db, user).create(data)


@mood.get("/{entry_id}", response_model=MoodEntryOut)
def get_mood(entry_id: uuid.UUID, user: CurrentUser, db: DB):
    return MoodRepository(db, user.id).get(entry_id)


@mood.patch("/{entry_id}", response_model=MoodEntryOut)
def update_mood(entry_id: uuid.UUID, data: MoodEntryUpdate, user: CurrentUser, db: DB):
    svc = MoodService(db, user)
    return svc.update(svc.repo.get(entry_id), data)


@mood.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_mood(entry_id: uuid.UUID, user: CurrentUser, db: DB):
    repo = MoodRepository(db, user.id)
    repo.delete(repo.get(entry_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- Sleep ----------------

sleep = APIRouter(prefix="/sleep-records", tags=["sleep"])


@sleep.get("", response_model=Page[SleepRecordOut])
def list_sleep(
    user: CurrentUser,
    db: DB,
    start: date | None = None,
    end: date | None = None,
    limit: int = Limit,
    offset: int = Offset,
):
    repo = SleepRepository(db, user.id)
    items, total = repo.paginate(repo.in_range(start, end), limit, offset)
    return Page(items=items, total=total, limit=limit, offset=offset)


@sleep.get("/stats", response_model=SleepStats)
def get_sleep_stats(user: CurrentUser, db: DB, period: Literal["day", "week", "month"] = "week"):
    return sleep_stats(db, user, period)


@sleep.post("", response_model=SleepRecordOut, status_code=status.HTTP_201_CREATED)
def create_sleep(data: SleepRecordCreate, user: CurrentUser, db: DB):
    return SleepService(db, user).create(data)


@sleep.get("/{record_id}", response_model=SleepRecordOut)
def get_sleep(record_id: uuid.UUID, user: CurrentUser, db: DB):
    return SleepRepository(db, user.id).get(record_id)


@sleep.put("/{record_id}", response_model=SleepRecordOut)
def update_sleep(record_id: uuid.UUID, data: SleepRecordUpdate, user: CurrentUser, db: DB):
    svc = SleepService(db, user)
    return svc.update(svc.repo.get(record_id), data)


@sleep.delete("/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_sleep(record_id: uuid.UUID, user: CurrentUser, db: DB):
    repo = SleepRepository(db, user.id)
    repo.delete(repo.get(record_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- Journal ----------------

journal = APIRouter(prefix="/journal", tags=["journal"])


@journal.get("/entries", response_model=Page[JournalEntryOut])
def list_journal(
    user: CurrentUser,
    db: DB,
    q: str | None = Query(default=None, max_length=100),
    tag: str | None = Query(default=None, max_length=40),
    start: date | None = None,
    end: date | None = None,
    limit: int = Limit,
    offset: int = Offset,
):
    items, total = JournalService(db, user).search(q, tag, start, end, limit, offset)
    return Page(items=items, total=total, limit=limit, offset=offset)


@journal.post("/entries", response_model=JournalEntryOut, status_code=status.HTTP_201_CREATED)
def create_journal(data: JournalEntryCreate, user: CurrentUser, db: DB):
    return JournalService(db, user).create(data)


@journal.get("/entries/{entry_id}", response_model=JournalEntryOut)
def get_journal(entry_id: uuid.UUID, user: CurrentUser, db: DB):
    return JournalRepository(db, user.id).get(entry_id)


@journal.patch("/entries/{entry_id}", response_model=JournalEntryOut)
def update_journal(entry_id: uuid.UUID, data: JournalEntryUpdate, user: CurrentUser, db: DB):
    svc = JournalService(db, user)
    return svc.update(svc.repo.get(entry_id), data)


@journal.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_journal(entry_id: uuid.UUID, user: CurrentUser, db: DB):
    repo = JournalRepository(db, user.id)
    repo.delete(repo.get(entry_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@journal.get("/tags", response_model=list[TagOut])
def list_tags(user: CurrentUser, db: DB):
    repo = TagRepository(db, user.id)
    return repo.all(repo.base_query().order_by(repo.model.name))


@journal.post("/tags", response_model=TagOut, status_code=status.HTTP_201_CREATED)
def create_tag(data: TagCreate, user: CurrentUser, db: DB):
    repo = TagRepository(db, user.id)
    tag = repo.get_or_create([data.name.strip()])[0]
    if data.color:
        tag.color = data.color
    db.commit()
    db.refresh(tag)
    return tag


@journal.delete("/tags/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(tag_id: uuid.UUID, user: CurrentUser, db: DB):
    repo = TagRepository(db, user.id)
    repo.delete(repo.get(tag_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)

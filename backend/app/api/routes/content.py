import uuid
from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select

from app.api.deps import DB, AdminUser, CurrentUser
from app.core.config import get_settings
from app.core.security import utcnow
from app.models import (
    EducationalResource,
    ExerciseCompletion,
    Reminder,
    SavedResource,
    WellnessExercise,
)
from app.repositories.tracking import ReminderRepository
from app.schemas.content import (
    CompletionIn,
    ExerciseCreate,
    ExerciseOut,
    ReminderCreate,
    ReminderOut,
    ReminderUpdate,
    ResourceCreate,
    ResourceOut,
    ResourceSummaryOut,
    ResourceUpdate,
    UpcomingReminder,
    WellnessProgress,
)
from app.services import reminder_service
from app.services.safety import countries, crisis_resources
from app.services.timeutils import as_aware

# ---------------- Wellness ----------------

wellness = APIRouter(prefix="/wellness", tags=["wellness"])


def _with_progress(db: DB, user_id: uuid.UUID, exercises: list[WellnessExercise]) -> list[ExerciseOut]:
    stats = {
        row.exercise_id: (row.n, row.last)
        for row in db.execute(
            select(
                ExerciseCompletion.exercise_id,
                func.count().label("n"),
                func.max(ExerciseCompletion.completed_at).label("last"),
            )
            .where(ExerciseCompletion.user_id == user_id)
            .group_by(ExerciseCompletion.exercise_id)
        )
    }
    out = []
    for ex in exercises:
        n, last = stats.get(ex.id, (0, None))
        out.append(ExerciseOut.model_validate(ex).model_copy(update={"completed_count": n, "last_completed_at": last}))
    return out


@wellness.get("/exercises", response_model=list[ExerciseOut])
def list_exercises(user: CurrentUser, db: DB, category: str | None = None):
    q = select(WellnessExercise).where(WellnessExercise.is_published.is_(True))
    if category:
        q = q.where(WellnessExercise.category == category)
    return _with_progress(
        db, user.id, list(db.scalars(q.order_by(WellnessExercise.sort_order, WellnessExercise.title)))
    )


@wellness.get("/exercises/{slug}", response_model=ExerciseOut)
def get_exercise(slug: str, user: CurrentUser, db: DB):
    ex = db.scalar(
        select(WellnessExercise).where(WellnessExercise.slug == slug, WellnessExercise.is_published.is_(True))
    )
    if ex is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exercice introuvable")
    return _with_progress(db, user.id, [ex])[0]


@wellness.post("/exercises/{slug}/complete", status_code=status.HTTP_201_CREATED)
def complete_exercise(slug: str, data: CompletionIn, user: CurrentUser, db: DB) -> dict:
    ex = db.scalar(select(WellnessExercise).where(WellnessExercise.slug == slug))
    if ex is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exercice introuvable")
    db.add(
        ExerciseCompletion(
            user_id=user.id, exercise_id=ex.id, completed_at=utcnow(), duration_seconds=data.duration_seconds
        )
    )
    db.commit()
    return {"detail": "Séance enregistrée"}


@wellness.get("/progress", response_model=WellnessProgress)
def progress(user: CurrentUser, db: DB):
    rows = db.execute(
        select(ExerciseCompletion, WellnessExercise.category, WellnessExercise.duration_minutes)
        .join(WellnessExercise, WellnessExercise.id == ExerciseCompletion.exercise_id)
        .where(ExerciseCompletion.user_id == user.id)
    ).all()
    week_ago = utcnow() - timedelta(days=7)
    cats = Counter(cat for _, cat, _ in rows)
    return WellnessProgress(
        total_sessions=len(rows),
        total_minutes=sum(round((c.duration_seconds or minutes * 60) / 60) for c, _, minutes in rows),
        sessions_last_7_days=sum(1 for c, _, _ in rows if as_aware(c.completed_at) >= week_ago),
        favourite_category=cats.most_common(1)[0][0] if cats else None,
    )


# ---------------- Educational resources ----------------

resources = APIRouter(prefix="/resources", tags=["resources"])


def _saved_ids(db: DB, user_id: uuid.UUID) -> set[uuid.UUID]:
    return set(db.scalars(select(SavedResource.resource_id).where(SavedResource.user_id == user_id)))


def _published(db: DB, slug: str) -> EducationalResource:
    res = db.scalar(
        select(EducationalResource).where(EducationalResource.slug == slug, EducationalResource.is_published.is_(True))
    )
    if res is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ressource introuvable")
    return res


@resources.get("", response_model=list[ResourceSummaryOut])
def list_resources(
    user: CurrentUser,
    db: DB,
    category: str | None = None,
    saved: bool = False,
    q: str | None = Query(default=None, max_length=80),
):
    query = select(EducationalResource).where(EducationalResource.is_published.is_(True))
    if category:
        query = query.where(EducationalResource.category == category)
    if q:
        like = f"%{q.lower()}%"
        query = query.where(
            func.lower(EducationalResource.title).like(like) | func.lower(EducationalResource.summary).like(like)
        )
    saved_ids = _saved_ids(db, user.id)
    items = [
        ResourceSummaryOut.model_validate(r).model_copy(update={"saved": r.id in saved_ids})
        for r in db.scalars(query.order_by(EducationalResource.category, EducationalResource.title))
    ]
    return [i for i in items if i.saved] if saved else items


@resources.get("/{slug}", response_model=ResourceOut)
def get_resource(slug: str, user: CurrentUser, db: DB):
    res = _published(db, slug)
    return ResourceOut.model_validate(res).model_copy(update={"saved": res.id in _saved_ids(db, user.id)})


@resources.put("/{slug}/save", status_code=status.HTTP_204_NO_CONTENT)
def save_resource(slug: str, user: CurrentUser, db: DB):
    res = _published(db, slug)
    if res.id not in _saved_ids(db, user.id):
        db.add(SavedResource(user_id=user.id, resource_id=res.id))
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@resources.delete("/{slug}/save", status_code=status.HTTP_204_NO_CONTENT)
def unsave_resource(slug: str, user: CurrentUser, db: DB):
    res = _published(db, slug)
    row = db.scalar(select(SavedResource).where(SavedResource.user_id == user.id, SavedResource.resource_id == res.id))
    if row:
        db.delete(row)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- Reminders ----------------

reminders = APIRouter(prefix="/reminders", tags=["reminders"])


@reminders.get("", response_model=list[ReminderOut])
def list_reminders(user: CurrentUser, db: DB):
    repo = ReminderRepository(db, user.id)
    return repo.all(repo.ordered())


@reminders.get("/upcoming", response_model=list[UpcomingReminder])
def upcoming_reminders(user: CurrentUser, db: DB, limit: int = Query(default=5, ge=1, le=20)):
    return [UpcomingReminder(reminder=r, next_at=at) for r, at in reminder_service.upcoming(db, user, utcnow(), limit)]


@reminders.get("/templates")
def reminder_templates() -> dict:
    """Gentle, non-guilt-inducing default wording for each reminder type."""
    return {k: {"title": t, "message": m} for k, (t, m) in reminder_service.DEFAULT_REMINDERS.items()}


@reminders.post("", response_model=ReminderOut, status_code=status.HTTP_201_CREATED)
def create_reminder(data: ReminderCreate, user: CurrentUser, db: DB):
    repo = ReminderRepository(db, user.id)
    if len(repo.all()) >= 20:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "20 rappels maximum")
    message = data.message or reminder_service.DEFAULT_REMINDERS[data.kind][1]
    return repo.add(Reminder(user_id=user.id, **data.model_dump(exclude={"message"}), message=message))


@reminders.patch("/{reminder_id}", response_model=ReminderOut)
def update_reminder(reminder_id: uuid.UUID, data: ReminderUpdate, user: CurrentUser, db: DB):
    repo = ReminderRepository(db, user.id)
    r = repo.get(reminder_id)
    for key, value in data.model_dump(exclude_unset=True, exclude={"clear_pause"}).items():
        if value is not None or key == "paused_until":
            setattr(r, key, value)
    if data.clear_pause:
        r.paused_until = None
    return repo.save(r)


@reminders.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(reminder_id: uuid.UUID, user: CurrentUser, db: DB):
    repo = ReminderRepository(db, user.id)
    repo.delete(repo.get(reminder_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------------- Safety ----------------

safety = APIRouter(prefix="/safety", tags=["safety"])


@safety.get("/countries")
def get_countries() -> list[dict]:
    """Countries whose emergency numbers have been verified (public)."""
    return countries()


@safety.get("/crisis-resources")
def get_crisis_resources(country: str | None = Query(default=None, pattern=r"^[A-Z]{2}$")) -> dict:
    """Public (no auth) so it is reachable even when logged out."""
    return crisis_resources(country)


# ---------------- Admin ----------------

admin = APIRouter(prefix="/admin", tags=["admin"])


@admin.get("/resources", response_model=list[ResourceOut])
def admin_list_resources(_: AdminUser, db: DB):
    return list(db.scalars(select(EducationalResource).order_by(EducationalResource.updated_at.desc())))


@admin.post("/resources", response_model=ResourceOut, status_code=status.HTTP_201_CREATED)
def admin_create_resource(data: ResourceCreate, _: AdminUser, db: DB):
    if db.scalar(select(EducationalResource.id).where(EducationalResource.slug == data.slug)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce slug existe déjà")
    _check_publishable(data.is_published, data.review_status, data.sources)
    res = EducationalResource(**data.model_dump(mode="json"))
    if data.review_status == "approved":
        res.reviewed_at = utcnow()
    db.add(res)
    db.commit()
    db.refresh(res)
    return res


@admin.patch("/resources/{resource_id}", response_model=ResourceOut)
def admin_update_resource(resource_id: uuid.UUID, data: ResourceUpdate, _: AdminUser, db: DB):
    res = db.get(EducationalResource, resource_id)
    if res is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ressource introuvable")
    changes = data.model_dump(mode="json", exclude_unset=True)
    for key, value in changes.items():
        setattr(res, key, value)
    if changes.get("review_status") == "approved":
        res.reviewed_at = utcnow()
    _check_publishable(res.is_published, res.review_status, res.sources)
    db.commit()
    db.refresh(res)
    return res


@admin.delete("/resources/{resource_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_resource(resource_id: uuid.UUID, _: AdminUser, db: DB):
    res = db.get(EducationalResource, resource_id)
    if res is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ressource introuvable")
    db.delete(res)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _check_publishable(is_published: bool, review_status: str, sources) -> None:
    """Medical content may only be published with at least one source. Draft content can be
    published in non-production for testing, flagged in the UI by its review_status."""
    if is_published and not sources:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Une ressource publiée doit citer au moins une source"
        )
    if is_published and review_status != "approved" and get_settings().environment == "production":
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "En production, seules les ressources validées par un professionnel peuvent être publiées",
        )


@admin.post("/exercises", response_model=ExerciseOut, status_code=status.HTTP_201_CREATED)
def admin_create_exercise(data: ExerciseCreate, _: AdminUser, db: DB):
    if db.scalar(select(WellnessExercise.id).where(WellnessExercise.slug == data.slug)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ce slug existe déjà")
    ex = WellnessExercise(**data.model_dump(mode="json"))
    db.add(ex)
    db.commit()
    db.refresh(ex)
    return ex


@admin.delete("/exercises/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_exercise(exercise_id: uuid.UUID, _: AdminUser, db: DB):
    ex = db.get(WellnessExercise, exercise_id)
    if ex is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Exercice introuvable")
    db.delete(ex)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

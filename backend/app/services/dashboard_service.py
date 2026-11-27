from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models import ExerciseCompletion, JournalEntry, User, WellnessExercise
from app.repositories.tracking import MoodRepository, SleepRepository
from app.services import reminder_service
from app.services.analytics_service import AnalyticsService
from app.services.timeutils import as_aware, today_for, user_zone


def _greeting(hour: int) -> str:
    if 5 <= hour < 12:
        return "Bonjour"
    if 12 <= hour < 18:
        return "Bon après-midi"
    return "Bonsoir"


def recommend_exercise(db: Session, context: dict) -> tuple[WellnessExercise | None, str]:
    """Simple, explainable rules. The reason is shown to the user."""
    published = select(WellnessExercise).where(WellnessExercise.is_published.is_(True))
    category, reason = None, None
    if context.get("hour", 12) >= 21:
        category, reason = "sleep", "Proposé parce que la soirée est avancée."
    elif (context.get("stress") or 0) >= 7:
        category, reason = "breathing", "Proposé parce que tu as noté un niveau de stress élevé aujourd'hui."
    elif context.get("last_sleep_minutes") is not None and context["last_sleep_minutes"] < 360:
        category, reason = "relaxation", "Proposé parce que ta dernière nuit enregistrée était courte."
    if category:
        ex = db.scalar(published.where(WellnessExercise.category == category).order_by(WellnessExercise.sort_order))
        if ex:
            return ex, reason or ""
    exercises = list(db.scalars(published.order_by(WellnessExercise.sort_order)))
    if not exercises:
        return None, ""
    return exercises[
        context.get("day_index", 0) % len(exercises)
    ], "La suggestion du jour, à faire seulement si tu en as envie."


def _usual_sleep(db: Session, user: User, before) -> int | None:
    """Median night length over the 28 days before `before`; None under 7 nights (not enough to say)."""
    from statistics import median

    repo = SleepRepository(db, user.id)
    nights = repo.all(repo.in_range(before - timedelta(days=28), before - timedelta(days=1)))
    if len(nights) < 7:
        return None
    return round(median(n.duration_minutes for n in nights))


def build_dashboard(db: Session, user: User) -> dict:
    tz = user_zone(db, user)
    now = utcnow()
    local_now = now.astimezone(tz)
    today = today_for(tz)

    moods = MoodRepository(db, user.id)
    today_entries = moods.all(moods.in_range(today, today))
    sleeps = SleepRepository(db, user.id)
    last_sleep = db.scalars(sleeps.in_range().limit(1)).first()

    analytics = AnalyticsService(db, user)
    week = analytics.daily_series(today - timedelta(days=6), today)

    journal_count_week = db.scalar(
        select(func.count()).where(
            JournalEntry.user_id == user.id, JournalEntry.entry_date >= today - timedelta(days=6)
        )
    )
    last_journal = db.scalar(
        select(JournalEntry.entry_date)
        .where(JournalEntry.user_id == user.id)
        .order_by(JournalEntry.entry_date.desc())
        .limit(1)
    )
    exercises_week = db.scalar(
        select(func.count()).where(
            ExerciseCompletion.user_id == user.id, ExerciseCompletion.completed_at >= now - timedelta(days=7)
        )
    )

    latest = today_entries[0] if today_entries else None
    exercise, reason = recommend_exercise(
        db,
        {
            "hour": local_now.hour,
            "stress": latest.stress if latest else None,
            "last_sleep_minutes": last_sleep.duration_minutes if last_sleep else None,
            "day_index": today.toordinal(),
        },
    )
    upcoming = reminder_service.upcoming(db, user, now)

    return {
        "greeting": f"{_greeting(local_now.hour)}, {user.display_name}",
        "today": today.isoformat(),
        "hidden_metrics": sorted(analytics.hidden),
        "checkins_today": [
            {
                "id": str(e.id),
                "recorded_at": as_aware(e.recorded_at).isoformat(),
                "mood": e.mood,
                "energy": e.energy,
                "stress": e.stress,
            }
            for e in today_entries
        ],
        "last_sleep": None
        if last_sleep is None or "sleep" in analytics.hidden
        else {
            "id": str(last_sleep.id),
            "sleep_date": last_sleep.sleep_date.isoformat(),
            "duration_minutes": last_sleep.duration_minutes,
            "quality": last_sleep.quality,
            "awakenings": last_sleep.awakenings,
            "bedtime": as_aware(last_sleep.bedtime).isoformat(),
            "wake_time": as_aware(last_sleep.wake_time).isoformat(),
            "usual_minutes": _usual_sleep(db, user, last_sleep.sleep_date),
        },
        "week": [p.as_dict(analytics.hidden) for p in week],
        "journal": {
            "entries_last_7_days": journal_count_week or 0,
            "last_entry_date": last_journal.isoformat() if last_journal else None,
        },
        "wellness": {
            "sessions_last_7_days": exercises_week or 0,
            "recommended": None
            if exercise is None
            else {
                "id": str(exercise.id),
                "slug": exercise.slug,
                "title": exercise.title,
                "category": exercise.category,
                "duration_minutes": exercise.duration_minutes,
                "reason": reason,
            },
        },
        "upcoming_reminders": [
            {"id": str(r.id), "kind": r.kind, "title": r.title, "next_at": at.isoformat()} for r, at in upcoming
        ],
    }

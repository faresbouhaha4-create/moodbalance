"""Reminder scheduling helpers. Notifications are delivered as *local* notifications
by the mobile app (no server push needed); the server is the source of truth for
the schedule so it syncs across devices."""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import NotificationPreferences, Reminder, User
from app.repositories.tracking import ReminderRepository
from app.services.timeutils import user_zone

DEFAULT_REMINDERS = {
    "mood_checkin": ("Petit point sur ta journée", "Quand tu veux, prends un instant pour noter ton humeur."),
    "sleep": ("Ta nuit", "Si tu le souhaites, note comment s'est passée ta nuit."),
    "journal": ("Un moment pour toi", "Ton journal est là si tu as envie d'écrire quelques lignes."),
    "relaxation": ("Une pause douce", "Une minute de respiration peut faire du bien. Sans obligation."),
    "routine": ("Ta routine", "Un petit rappel pour ta routine du jour."),
}


def next_occurrence(reminder: Reminder, tz: ZoneInfo, now: datetime, paused_until: date | None) -> datetime | None:
    if not reminder.enabled:
        return None
    pause = max(filter(None, [reminder.paused_until, paused_until]), default=None)
    local_now = now.astimezone(tz)
    for offset in range(0, 15):
        day = local_now.date() + timedelta(days=offset)
        if pause and day <= pause:
            continue
        if day.isoweekday() not in (reminder.days_of_week or []):
            continue
        candidate = datetime.combine(day, reminder.time_of_day, tzinfo=tz)
        if candidate > local_now:
            return candidate
    return None


def upcoming(db: Session, user: User, now: datetime, limit: int = 3) -> list[tuple[Reminder, datetime]]:
    prefs = db.query(NotificationPreferences).filter_by(user_id=user.id).first()
    if prefs and not prefs.enabled:
        return []
    tz = user_zone(db, user)
    repo = ReminderRepository(db, user.id)
    items = []
    for r in repo.all(repo.ordered()):
        nxt = next_occurrence(r, tz, now, prefs.paused_until if prefs else None)
        if nxt:
            items.append((r, nxt))
    items.sort(key=lambda t: t[1])
    return items[:limit]

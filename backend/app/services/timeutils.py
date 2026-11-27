from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.orm import Session

from app.models import User, UserPreferences


def user_zone(db: Session, user: User) -> ZoneInfo:
    prefs = user.preferences or db.query(UserPreferences).filter_by(user_id=user.id).first()
    try:
        return ZoneInfo(prefs.timezone if prefs else "UTC")
    except ZoneInfoNotFoundError:
        return ZoneInfo("UTC")


def local_date_of(moment: datetime, tz: ZoneInfo) -> date:
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(tz).date()


def today_for(tz: ZoneInfo) -> date:
    return datetime.now(tz).date()


def as_aware(moment: datetime) -> datetime:
    """SQLite drops tzinfo; normalise to aware UTC for comparisons."""
    return moment if moment.tzinfo else moment.replace(tzinfo=UTC)

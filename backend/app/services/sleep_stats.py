from datetime import timedelta
from statistics import mean, pstdev

from sqlalchemy.orm import Session

from app.models import User
from app.repositories.tracking import SleepRepository
from app.schemas.tracking import SleepStats
from app.services.timeutils import as_aware, today_for, user_zone

PERIOD_DAYS = {"day": 1, "week": 7, "month": 30}


def sleep_stats(db: Session, user: User, period: str) -> SleepStats:
    tz = user_zone(db, user)
    end = today_for(tz)
    start = end - timedelta(days=PERIOD_DAYS[period] - 1)
    repo = SleepRepository(db, user.id)
    records = repo.all(repo.in_range(start, end))

    durations = [r.duration_minutes for r in records]
    qualities = [r.quality for r in records if r.quality is not None]
    bed_minutes = []
    for r in records:
        local = as_aware(r.bedtime).astimezone(tz)
        m = local.hour * 60 + local.minute
        bed_minutes.append(m + 1440 if m < 720 else m)

    daily: dict[str, dict] = {}
    for r in sorted(records, key=lambda r: r.sleep_date):
        key = r.sleep_date.isoformat()
        row = daily.setdefault(key, {"date": key, "minutes": 0, "quality": None, "awakenings": 0})
        row["minutes"] += r.duration_minutes
        row["awakenings"] += r.awakenings
        if r.quality is not None:
            row["quality"] = r.quality

    return SleepStats(
        period=period,
        start=start,
        end=end,
        nights_recorded=len({r.sleep_date for r in records}),
        average_duration_minutes=round(mean(durations), 1) if durations else None,
        average_quality=round(mean(qualities), 1) if qualities else None,
        average_awakenings=round(mean(r.awakenings for r in records), 1) if records else None,
        shortest_minutes=min(durations) if durations else None,
        longest_minutes=max(durations) if durations else None,
        bedtime_variability_minutes=round(pstdev(bed_minutes), 1) if len(bed_minutes) >= 2 else None,
        daily=list(daily.values()),
    )

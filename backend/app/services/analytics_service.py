"""Transparent, explainable statistics on the user's own data.

Principles (see docs/ETHICS.md):
- Observations, never diagnoses, predictions or causal claims.
- Nothing is concluded below a minimum amount of data.
- Every insight carries the numbers it is based on (`basis`).
- Metrics the user chose to hide are never computed or shown.
"""

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from statistics import mean, median, pstdev

from sqlalchemy.orm import Session

from app.models import MoodEntry, SleepRecord, User, UserPreferences
from app.repositories.tracking import MoodRepository, SleepRepository
from app.services.timeutils import as_aware, today_for, user_zone

MIN_DAYS_FOR_TRENDS = 7
MIN_PAIRS_FOR_COMPARISON = 7
MIN_FACTOR_OCCURRENCES = 4
METRICS = ("mood", "energy", "irritability", "stress", "anxiety", "agitation", "motivation", "activity", "impulsivity")
METRIC_LABELS = {
    "mood": "humeur",
    "energy": "énergie",
    "irritability": "irritabilité",
    "stress": "stress",
    "anxiety": "anxiété",
    "agitation": "agitation",
    "motivation": "motivation",
    "activity": "activité",
    "impulsivity": "impulsivité",
}
# Personal-baseline comparison ("compared with your usual habits")
RECENT_DAYS = 7
USUAL_DAYS = 28
MIN_RECENT_DAYS = 4
MIN_USUAL_DAYS = 10
NOTABLE_SCORE_DIFF = 1.5
NOTABLE_SLEEP_DIFF_MIN = 45
USUAL_CAUTION = (
    "Un écart avec tes habitudes n'a pas de signification médicale en soi. "
    "S'il t'interpelle, tu peux en parler avec ton ou ta professionnel·le de santé."
)
CAUTION = "Il s'agit d'une observation dans tes données, pas d'une relation de cause à effet."


@dataclass
class DayPoint:
    date: date
    mood: float | None = None
    energy: float | None = None
    irritability: float | None = None
    stress: float | None = None
    anxiety: float | None = None
    agitation: float | None = None
    motivation: float | None = None
    activity: float | None = None
    impulsivity: float | None = None
    sleep_minutes: int | None = None
    sleep_quality: float | None = None
    entries: int = 0

    def as_dict(self, hidden: set[str]) -> dict:
        d = {
            "date": self.date.isoformat(),
            "entries": self.entries,
            "mood": _r(self.mood),
            "energy": _r(self.energy),
            **{m: _r(getattr(self, m)) for m in METRICS if m not in ("mood", "energy")},
            "sleep_minutes": self.sleep_minutes,
            "sleep_quality": _r(self.sleep_quality),
        }
        for m in hidden:
            if m == "sleep":
                d.pop("sleep_minutes", None)
                d.pop("sleep_quality", None)
            else:
                d.pop(m, None)
        return d


@dataclass
class Insight:
    id: str
    title: str
    text: str
    basis: dict = field(default_factory=dict)
    caution: str | None = CAUTION


def _r(v: float | None) -> float | None:
    return None if v is None else round(v, 1)


def _avg(values: list) -> float | None:
    vals = [v for v in values if v is not None]
    return mean(vals) if vals else None


def _pearson(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 3:
        return None
    mx, my = mean(xs), mean(ys)
    sx, sy = pstdev(xs), pstdev(ys)
    if sx == 0 or sy == 0:
        return None
    return sum((x - mx) * (y - my) for x, y in zip(xs, ys, strict=True)) / (len(xs) * sx * sy)


def _fr(v: float | None) -> str:
    """One decimal, French notation (7,3)."""
    return "—" if v is None else f"{v:.1f}".replace(".", ",")


def _hours(minutes: float) -> str:
    h, m = divmod(round(minutes), 60)
    nb = "\u00a0"  # never split a duration across lines
    return f"{h}{nb}h{nb}{m:02d}" if m else f"{h}{nb}h"


class AnalyticsService:
    def __init__(self, db: Session, user: User):
        self.db, self.user = db, user
        self.tz = user_zone(db, user)
        prefs = user.preferences or db.query(UserPreferences).filter_by(user_id=user.id).first()
        self.hidden: set[str] = set(prefs.hidden_metrics if prefs else [])

    # ---------- raw data ----------

    def _moods(self, start: date, end: date) -> list[MoodEntry]:
        repo = MoodRepository(self.db, self.user.id)
        return repo.all(repo.in_range(start, end))

    def _sleeps(self, start: date, end: date) -> list[SleepRecord]:
        repo = SleepRepository(self.db, self.user.id)
        return repo.all(repo.in_range(start, end))

    def daily_series(self, start: date, end: date) -> list[DayPoint]:
        days: dict[date, DayPoint] = {}
        d = start
        while d <= end:
            days[d] = DayPoint(date=d)
            d += timedelta(days=1)

        by_day: dict[date, list[MoodEntry]] = defaultdict(list)
        for e in self._moods(start, end):
            by_day[e.local_date].append(e)
        for day, entries in by_day.items():
            p = days[day]
            p.entries = len(entries)
            for m in METRICS:
                setattr(p, m, _avg([getattr(e, m) for e in entries]))

        sleep_by_day: dict[date, list[SleepRecord]] = defaultdict(list)
        for s in self._sleeps(start, end):
            sleep_by_day[s.sleep_date].append(s)
        for day, records in sleep_by_day.items():
            days[day].sleep_minutes = sum(r.duration_minutes for r in records)
            days[day].sleep_quality = _avg([r.quality for r in records])
        return list(days.values())

    # ---------- public API ----------

    def overview(self, start: date, end: date) -> dict:
        series = self.daily_series(start, end)
        tracked = [p for p in series if p.entries]
        slept = [p for p in series if p.sleep_minutes]
        summary: dict = {"days_in_period": len(series), "days_with_mood": len(tracked), "nights_with_sleep": len(slept)}
        for m in METRICS:
            if m in self.hidden:
                continue
            vals = [getattr(p, m) for p in tracked if getattr(p, m) is not None]
            summary[m] = {
                "average": _r(_avg(vals)),
                "min": _r(min(vals)) if vals else None,
                "max": _r(max(vals)) if vals else None,
                "variability": _r(pstdev(vals)) if len(vals) >= 2 else None,
            }
        if "sleep" not in self.hidden:
            mins = [p.sleep_minutes for p in slept]
            summary["sleep"] = {
                "average_minutes": _r(_avg(mins)),
                "average_quality": _r(_avg([p.sleep_quality for p in slept])),
            }
        return {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "hidden_metrics": sorted(self.hidden),
            "summary": summary,
            "daily": [p.as_dict(self.hidden) for p in series],
            "weekly": self._weekly(series),
            "insights": [i.__dict__ for i in self.insights(series)],
            "usual_comparison": self.usual_comparison(end),
            "previous_period": self._previous_summary(start, end),
            "enough_data": len(tracked) >= MIN_DAYS_FOR_TRENDS,
            "min_days_required": MIN_DAYS_FOR_TRENDS,
        }

    def _previous_summary(self, start: date, end: date) -> dict:
        """Same-length period just before, for period comparison (averages only)."""
        length = (end - start).days + 1
        p_end = start - timedelta(days=1)
        p_start = p_end - timedelta(days=length - 1)
        series = self.daily_series(p_start, p_end)
        tracked = [p for p in series if p.entries]
        out: dict = {"start": p_start.isoformat(), "end": p_end.isoformat(), "days_with_mood": len(tracked)}
        for m in METRICS:
            if m not in self.hidden:
                out[m] = _r(_avg([getattr(p, m) for p in tracked]))
        if "sleep" not in self.hidden:
            out["sleep_minutes"] = _r(_avg([p.sleep_minutes for p in series if p.sleep_minutes]))
        return out

    def usual_comparison(self, end: date) -> dict:
        """Last 7 days vs the 28 days before them: descriptive, per metric, with data minimums."""
        recent = self.daily_series(end - timedelta(days=RECENT_DAYS - 1), end)
        usual = self.daily_series(end - timedelta(days=RECENT_DAYS + USUAL_DAYS - 1), end - timedelta(days=RECENT_DAYS))
        rows = []
        keys = [m for m in ("mood", "energy", "activity", "motivation", "agitation", "anxiety") if m not in self.hidden]
        if "sleep" not in self.hidden:
            keys.append("sleep_minutes")
        for key in keys:
            r_vals = [getattr(p, key) for p in recent if getattr(p, key)]
            u_vals = [getattr(p, key) for p in usual if getattr(p, key)]
            if key != "sleep_minutes":
                r_vals = [getattr(p, key) for p in recent if getattr(p, key) is not None]
                u_vals = [getattr(p, key) for p in usual if getattr(p, key) is not None]
            if len(r_vals) < MIN_RECENT_DAYS or len(u_vals) < MIN_USUAL_DAYS:
                continue
            r_avg, u_avg = mean(r_vals), mean(u_vals)
            diff = r_avg - u_avg
            threshold = NOTABLE_SLEEP_DIFF_MIN if key == "sleep_minutes" else NOTABLE_SCORE_DIFF
            rows.append(
                {
                    "metric": "sleep" if key == "sleep_minutes" else key,
                    "unit": "minutes" if key == "sleep_minutes" else "score",
                    "recent": _r(r_avg),
                    "usual": _r(u_avg),
                    "difference": _r(diff),
                    "notable": abs(diff) >= threshold,
                    "recent_days": len(r_vals),
                    "usual_days": len(u_vals),
                }
            )
        return {
            "recent_days": RECENT_DAYS,
            "usual_days": USUAL_DAYS,
            "rows": rows,
            "enough_data": bool(rows),
            "caution": USUAL_CAUTION,
        }

    def _usual_insight(self, end: date) -> Insight | None:
        comp = self.usual_comparison(end)
        notable = [r for r in comp["rows"] if r["notable"]]
        if not notable:
            return None
        parts = []
        for r in notable[:3]:
            if r["metric"] == "sleep":
                word = "plus court" if r["difference"] < 0 else "plus long"
                parts.append(
                    f"ton sommeil moyen ({_hours(r['recent'])}) est {word} que d'habitude ({_hours(r['usual'])})"
                )
            else:
                word = "plus haute" if r["difference"] > 0 else "plus basse"
                label = METRIC_LABELS[r["metric"]]
                poss = "ta" if label[0] not in "aeéiou" else "ton"
                values = f"{_fr(r['recent'])} contre {_fr(r['usual'])} sur 10"
                parts.append(f"{poss} {label} moyenne est {word} que d'habitude ({values})")
        return Insight(
            id="changes_from_usual",
            title="Par rapport à tes habitudes",
            text=f"Ces {RECENT_DAYS} derniers jours, "
            + " ; ".join(parts)
            + f", en comparant aux {USUAL_DAYS} jours précédents.",
            basis={"recent_days": RECENT_DAYS, "usual_days": USUAL_DAYS, "metrics": len(notable)},
            caution=USUAL_CAUTION,
        )

    def _weekly(self, series: list[DayPoint]) -> list[dict]:
        weeks: dict[tuple[int, int], list[DayPoint]] = defaultdict(list)
        for p in series:
            iso = p.date.isocalendar()
            weeks[(iso.year, iso.week)].append(p)
        out = []
        for (year, week), pts in sorted(weeks.items()):
            row = {
                "week": f"{year}-W{week:02d}",
                "start": min(p.date for p in pts).isoformat(),
                "days_tracked": sum(1 for p in pts if p.entries),
            }
            for m in METRICS:
                if m not in self.hidden:
                    row[m] = _r(_avg([getattr(p, m) for p in pts]))
            if "sleep" not in self.hidden:
                row["sleep_minutes"] = _r(_avg([p.sleep_minutes for p in pts]))
            out.append(row)
        return out

    def insights(self, series: list[DayPoint]) -> list[Insight]:
        tracked = [p for p in series if p.entries]
        n_days = len(series)
        if len(tracked) < MIN_DAYS_FOR_TRENDS:
            return [
                Insight(
                    id="not_enough_data",
                    title="Encore un peu de patience",
                    text=(
                        f"Tu as enregistré ton humeur sur {len(tracked)} jour(s) de cette période. "
                        f"Dès {MIN_DAYS_FOR_TRENDS} jours, MoodBalance pourra te montrer des tendances. "
                        "Aucune conclusion n'est tirée avant."
                    ),
                    basis={"days_with_mood": len(tracked), "required": MIN_DAYS_FOR_TRENDS},
                    caution=None,
                )
            ]
        out: list[Insight] = []
        usual = self._usual_insight(series[-1].date)
        if usual:
            out.append(usual)
        if "sleep" not in self.hidden:
            for metric, label in (("energy", "énergie"), ("mood", "humeur")):
                if metric in self.hidden:
                    continue
                ins = self._sleep_comparison(series, metric, label, n_days)
                if ins:
                    out.append(ins)
        if "mood" not in self.hidden:
            out.append(self._mood_range(tracked, n_days))
            fac = self._factor_insight(series[0].date, series[-1].date, n_days)
            if fac:
                out.append(fac)
        if "sleep" not in self.hidden:
            reg = self._bedtime_regularity(series[0].date, series[-1].date, n_days)
            if reg:
                out.append(reg)
        return out

    def _sleep_comparison(self, series, metric: str, label: str, n_days: int) -> Insight | None:
        pairs = [
            (p.sleep_minutes, getattr(p, metric)) for p in series if p.sleep_minutes and getattr(p, metric) is not None
        ]
        if len(pairs) < MIN_PAIRS_FOR_COMPARISON:
            return None
        cut = median(s for s, _ in pairs)
        low = [v for s, v in pairs if s < cut]
        high = [v for s, v in pairs if s >= cut]
        if len(low) < 3 or len(high) < 3:
            return None
        diff = mean(high) - mean(low)
        r = _pearson([float(s) for s, _ in pairs], [float(v) for _, v in pairs])
        if abs(diff) < 1 and (r is None or abs(r) < 0.3):
            return Insight(
                id=f"sleep_{metric}_no_pattern",
                title=f"Sommeil et {label}",
                text=(
                    f"Sur les {n_days} derniers jours, ton {label} n'a pas montré de différence notable "
                    "entre les nuits plus courtes et les nuits plus longues."
                ),
                basis={"paired_days": len(pairs), "difference": _r(diff), "correlation": _r(r)},
            )
        direction = "plus élevée" if diff < 0 else "plus basse"
        noun = "ton énergie" if metric == "energy" else "ton humeur"
        return Insight(
            id=f"sleep_{metric}",
            title=f"Sommeil et {label}",
            text=(
                f"Sur les {n_days} derniers jours, les jours où tu as enregistré moins de sommeil "
                f"(moins de {_hours(cut)}) ont aussi montré {noun} {direction} en moyenne "
                f"({_fr(mean(low))}/10 contre {_fr(mean(high))}/10 les autres jours)."
            ),
            basis={
                "paired_days": len(pairs),
                "sleep_threshold_minutes": round(cut),
                "average_short_sleep": _r(mean(low)),
                "average_long_sleep": _r(mean(high)),
                "correlation": _r(r),
            },
        )

    def _mood_range(self, tracked: list[DayPoint], n_days: int) -> Insight:
        vals = [p.mood for p in tracked if p.mood is not None]
        spread = pstdev(vals) if len(vals) >= 2 else 0.0
        return Insight(
            id="mood_range",
            title="Amplitude de ton humeur",
            text=(
                f"Sur les {n_days} derniers jours, ta moyenne quotidienne d'humeur a varié "
                f"entre {_fr(min(vals))} et {_fr(max(vals))} sur 10. "
                "Observer ces variations peut être utile à partager avec un professionnel de santé."
            ),
            basis={"days": len(vals), "min": _r(min(vals)), "max": _r(max(vals)), "std_dev": _r(spread)},
            caution=None,
        )

    def _factor_insight(self, start: date, end: date, n_days: int) -> Insight | None:
        entries = self._moods(start, end)
        counts = Counter(f for e in entries for f in e.factors)
        best = None
        for factor, count in counts.most_common():
            if count < MIN_FACTOR_OCCURRENCES:
                break
            with_f = [e.mood for e in entries if factor in e.factors]
            without = [e.mood for e in entries if factor not in e.factors]
            if len(without) < MIN_FACTOR_OCCURRENCES:
                continue
            diff = mean(with_f) - mean(without)
            if abs(diff) >= 1 and (best is None or abs(diff) > abs(best[1])):
                best = (factor, diff, mean(with_f), mean(without), count)
        if not best:
            return None
        factor, diff, avg_with, avg_without, count = best
        return Insight(
            id="factor_association",
            title="Un facteur qui revient",
            text=(
                f"Sur les {n_days} derniers jours, les observations où tu as noté « {factor} » "
                f"({count} fois) ont une humeur moyenne de {_fr(avg_with)}/10, "
                f"contre {_fr(avg_without)}/10 pour les autres."
            ),
            basis={"factor": factor, "occurrences": count, "avg_with": _r(avg_with), "avg_without": _r(avg_without)},
        )

    def _bedtime_regularity(self, start: date, end: date, n_days: int) -> Insight | None:
        records = self._sleeps(start, end)
        if len(records) < MIN_PAIRS_FOR_COMPARISON:
            return None
        minutes = []
        for r in records:
            local = as_aware(r.bedtime).astimezone(self.tz)
            m = local.hour * 60 + local.minute
            minutes.append(m + 1440 if m < 12 * 60 else m)  # keep after-midnight bedtimes contiguous
        spread = pstdev(minutes)
        avg = mean(minutes) % 1440
        return Insight(
            id="bedtime_regularity",
            title="Régularité du coucher",
            text=(
                f"Sur les {n_days} derniers jours, tu t'es couché·e en moyenne vers "
                f"{int(avg // 60):02d} h {int(avg % 60):02d}, avec un écart typique d'environ "
                f"{round(spread)} minutes d'une nuit à l'autre."
            ),
            basis={"nights": len(records), "std_dev_minutes": round(spread)},
            caution=None,
        )

    def default_range(self, days: int) -> tuple[date, date]:
        end = today_for(self.tz)
        return end - timedelta(days=days - 1), end

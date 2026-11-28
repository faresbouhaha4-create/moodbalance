"""Consented MoodBalance context for the assistant.

Only the categories listed in the user's AssistantSettings are read; nothing else is ever
queried. The summary is short, descriptive and cautious (no interpretation), and the list
of categories actually used is stored on the reply so the user can see it.
"""

from datetime import timedelta
from statistics import mean

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models import ExerciseCompletion, JournalEntry, MoodEntry, SleepRecord, User, WellnessExercise
from app.models.assistant import CONTEXT_SCOPES

WINDOW_DAYS = 14
JOURNAL_ENTRIES = 3
JOURNAL_CHARS = 280


def _avg(values: list) -> str:
    vals = [v for v in values if v is not None]
    return f"{mean(vals):.1f}/10" if vals else "non renseigné"


def _hm(minutes: float) -> str:
    return f"{int(minutes // 60)} h {int(minutes % 60):02d}"


def build_context(db: Session, user: User, scopes: list[str]) -> tuple[str | None, list[str]]:
    scopes = [s for s in CONTEXT_SCOPES if s in set(scopes)]
    if not scopes:
        return None, []
    since = utcnow() - timedelta(days=WINDOW_DAYS)
    lines: list[str] = []
    used: list[str] = []

    if "mood" in scopes or "trends" in scopes:
        moods = list(
            db.scalars(
                select(MoodEntry)
                .where(MoodEntry.user_id == user.id, MoodEntry.recorded_at >= since)
                .order_by(MoodEntry.recorded_at)
            )
        )
        if "mood" in scopes and moods:
            last = moods[-1]
            lines.append(
                f"- Humeur sur {WINDOW_DAYS} jours ({len(moods)} check-ins) : moyenne {_avg([m.mood for m in moods])}, "
                f"énergie {_avg([m.energy for m in moods])}, stress {_avg([m.stress for m in moods])}, "
                f"irritabilité {_avg([m.irritability for m in moods])}. Dernier check-in : humeur {last.mood}/10"
                + (f", énergie {last.energy}/10" if last.energy is not None else "")
                + "."
            )
            used.append("mood")
        if "trends" in scopes and len(moods) >= 6:
            half = len(moods) // 2
            before, after = mean(m.mood for m in moods[:half]), mean(m.mood for m in moods[half:])
            direction = "plus haute" if after - before >= 1 else "plus basse" if before - after >= 1 else "assez stable"
            values = [m.mood for m in moods]
            lines.append(
                f"- Tendance : humeur {direction} sur la seconde moitié de la période "
                f"({before:.1f} puis {after:.1f}/10), écart entre le plus bas et le plus haut : "
                f"{max(values) - min(values)} points."
            )
            used.append("trends")

    if "sleep" in scopes:
        nights = list(
            db.scalars(select(SleepRecord).where(SleepRecord.user_id == user.id, SleepRecord.wake_time >= since))
        )
        if nights:
            durations = [n.duration_minutes for n in nights]
            quality = [n.quality for n in nights if n.quality]
            lines.append(
                f"- Sommeil sur {WINDOW_DAYS} jours ({len(nights)} nuits notées) : "
                f"durée moyenne {_hm(mean(durations))}, "
                f"de {_hm(min(durations))} à {_hm(max(durations))}"
                + (f", qualité ressentie {mean(quality):.1f}/5" if quality else "")
                + "."
            )
            used.append("sleep")

    if "journal" in scopes:
        entries = list(
            db.scalars(
                select(JournalEntry)
                .where(JournalEntry.user_id == user.id)
                .order_by(JournalEntry.entry_date.desc())
                .limit(JOURNAL_ENTRIES)
            )
        )
        if entries:
            lines.append("- Dernières notes du journal (extraits) :")
            for e in entries:
                text = " ".join(e.content.split())
                text = text[:JOURNAL_CHARS] + ("…" if len(text) > JOURNAL_CHARS else "")
                lines.append(f"  · {e.entry_date.isoformat()}{f' « {e.title} »' if e.title else ''} : {text}")
            used.append("journal")

    if "exercises" in scopes:
        rows = db.execute(
            select(WellnessExercise.title)
            .join(ExerciseCompletion, ExerciseCompletion.exercise_id == WellnessExercise.id)
            .where(ExerciseCompletion.user_id == user.id, ExerciseCompletion.completed_at >= since)
        ).all()
        if rows:
            titles = sorted({r[0] for r in rows})
            lines.append(f"- Exercices faits récemment ({len(rows)} fois) : {', '.join(titles)}.")
            used.append("exercises")

    return ("\n".join(lines) if lines else None), used

"""GDPR data portability (art. 20): full export of the user's own data as JSON."""

from sqlalchemy.orm import Session

from app.core.security import utcnow
from app.models import (
    AssistantConversation,
    AssistantSettings,
    ConsentRecord,
    ExerciseCompletion,
    JournalEntry,
    MoodEntry,
    Reminder,
    ReportExport,
    SavedResource,
    SleepRecord,
    SupportPlan,
    User,
)
from app.repositories.tracking import select_user_rows


def _iso(v):
    return v.isoformat() if hasattr(v, "isoformat") else v


def export_user_data(db: Session, user: User) -> dict:
    def rows(model):
        return list(db.scalars(select_user_rows(model, user.id)))

    prefs = user.preferences
    return {
        "exported_at": utcnow().isoformat(),
        "format_version": 1,
        "account": {
            "email": user.email,
            "display_name": user.display_name,
            "created_at": _iso(user.created_at),
        },
        "preferences": {
            "timezone": prefs.timezone,
            "locale": prefs.locale,
            "mood_scale_labels": prefs.mood_scale_labels,
            "custom_emotions": prefs.custom_emotions,
            "custom_factors": prefs.custom_factors,
            "hidden_metrics": prefs.hidden_metrics,
            "goals": prefs.goals,
            "checkin_dimensions": prefs.checkin_dimensions,
        }
        if prefs
        else None,
        "consents": [
            {"type": c.consent_type, "version": c.version, "granted": c.granted, "at": _iso(c.created_at)}
            for c in rows(ConsentRecord)
        ],
        "mood_entries": [
            {
                "recorded_at": _iso(m.recorded_at),
                "mood": m.mood,
                "energy": m.energy,
                "irritability": m.irritability,
                "stress": m.stress,
                "anxiety": m.anxiety,
                "agitation": m.agitation,
                "motivation": m.motivation,
                "activity": m.activity,
                "impulsivity": m.impulsivity,
                "factors": m.factors,
                "emotions": [{"name": e.name, "intensity": e.intensity} for e in m.emotions],
                "note": m.note,
            }
            for m in rows(MoodEntry)
        ],
        "sleep_records": [
            {
                "bedtime": _iso(s.bedtime),
                "wake_time": _iso(s.wake_time),
                "duration_minutes": s.duration_minutes,
                "quality": s.quality,
                "awakenings": s.awakenings,
                "comment": s.comment,
            }
            for s in rows(SleepRecord)
        ],
        "journal_entries": [
            {
                "entry_date": _iso(j.entry_date),
                "title": j.title,
                "content": j.content,
                "emotions": j.emotions,
                "tags": [t.name for t in j.tags],
            }
            for j in rows(JournalEntry)
        ],
        "reminders": [
            {
                "kind": r.kind,
                "title": r.title,
                "time_of_day": _iso(r.time_of_day),
                "days_of_week": r.days_of_week,
                "enabled": r.enabled,
            }
            for r in rows(Reminder)
        ],
        "exercise_completions": [
            {"exercise_id": str(c.exercise_id), "completed_at": _iso(c.completed_at)} for c in rows(ExerciseCompletion)
        ],
        "support_plan": next(
            (
                {
                    "warning_signs": p.warning_signs,
                    "helpful_actions": p.helpful_actions,
                    "trusted_contacts": p.trusted_contacts,
                    "care_agreements": p.care_agreements,
                    "reminders_to_self": p.reminders_to_self,
                    "safe_places": p.safe_places,
                    "alert_message": p.alert_message,
                }
                for p in rows(SupportPlan)
            ),
            None,
        ),
        "saved_resources": [str(s.resource_id) for s in rows(SavedResource)],
        "report_exports": [
            {"period_start": _iso(r.period_start), "period_end": _iso(r.period_end), "created_at": _iso(r.created_at)}
            for r in rows(ReportExport)
        ],
        "assistant": {
            "context_scopes": next((a.context_scopes for a in rows(AssistantSettings)), []),
            "conversations": [
                {
                    "title": c.title,
                    "created_at": _iso(c.created_at),
                    "messages": [
                        {"role": m.role, "content": m.content, "provider": m.provider, "at": _iso(m.created_at)}
                        for m in c.messages
                    ],
                }
                for c in rows(AssistantConversation)
            ],
        },
    }

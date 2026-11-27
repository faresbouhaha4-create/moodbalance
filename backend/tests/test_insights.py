from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.models import Reminder, User
from app.services.reminder_service import next_occurrence

API = "/api/v1"


def _fill(client, h, days, short_sleep_low_energy=True):
    now = datetime.now(UTC)
    for d in range(days, 0, -1):
        wake = (now - timedelta(days=d)).replace(hour=6, minute=0, second=0, microsecond=0)
        short = d % 2 == 0
        hours = 5 if short else 8
        client.post(
            f"{API}/sleep-records",
            headers=h,
            json={"bedtime": (wake - timedelta(hours=hours)).isoformat(), "wake_time": wake.isoformat(), "quality": 3},
        )
        energy = 3 if (short and short_sleep_low_energy) else 7
        client.post(
            f"{API}/mood-entries",
            headers=h,
            json={
                "recorded_at": wake.replace(hour=10).isoformat(),
                "mood": 5 + (d % 3),
                "energy": energy,
                "stress": 4,
                "factors": ["Travail"] if short else ["Sport"],
            },
        )


def test_no_conclusion_without_enough_data(client, user):
    _fill(client, user["headers"], 3)
    data = client.get(f"{API}/analytics/overview?days=14", headers=user["headers"]).json()
    assert data["enough_data"] is False
    assert [i["id"] for i in data["insights"]] == ["not_enough_data"]


def test_sleep_energy_observation_with_caution(client, user):
    _fill(client, user["headers"], 14)
    data = client.get(f"{API}/analytics/overview?days=14", headers=user["headers"]).json()
    assert data["enough_data"] is True
    ins = {i["id"]: i for i in data["insights"]}
    assert "sleep_energy" in ins
    assert "moins de sommeil" in ins["sleep_energy"]["text"]
    assert "pas d'une relation de cause" in ins["sleep_energy"]["caution"]
    assert ins["sleep_energy"]["basis"]["paired_days"] >= 7
    # Never diagnostic vocabulary
    blob = " ".join(i["text"] for i in data["insights"]).lower()
    for word in ("diagnostic", "épisode", "hypomanie", "dépression", "traitement"):
        assert word not in blob
    assert len(data["daily"]) == 14 and data["weekly"]


def test_hidden_metrics_are_not_returned(client, user):
    _fill(client, user["headers"], 10)
    client.patch(f"{API}/me/preferences", headers=user["headers"], json={"hidden_metrics": ["energy", "sleep"]})
    data = client.get(f"{API}/analytics/overview?days=14", headers=user["headers"]).json()
    assert "energy" not in data["summary"] and "sleep" not in data["summary"]
    assert all("energy" not in d and "sleep_minutes" not in d for d in data["daily"])
    assert not any(i["id"].startswith("sleep_") for i in data["insights"])
    dash = client.get(f"{API}/dashboard", headers=user["headers"]).json()
    assert dash["last_sleep"] is None


def test_dashboard_shape(client, user):
    _fill(client, user["headers"], 2)
    client.post(f"{API}/mood-entries", headers=user["headers"], json={"mood": 6, "stress": 8})
    client.post(
        f"{API}/reminders",
        headers=user["headers"],
        json={"kind": "mood_checkin", "title": "Check-in", "time_of_day": "21:00"},
    )
    dash = client.get(f"{API}/dashboard", headers=user["headers"]).json()
    assert dash["greeting"].endswith("Alex")
    assert len(dash["checkins_today"]) >= 1
    assert len(dash["week"]) == 7
    assert dash["wellness"]["recommended"]["reason"]
    assert dash["upcoming_reminders"][0]["title"] == "Check-in"


def test_report_pdf_generation_and_history(client, user):
    _fill(client, user["headers"], 10)
    today = datetime.now(UTC).date()
    body = {
        "start": (today - timedelta(days=13)).isoformat(),
        "end": today.isoformat(),
        "sections": ["mood", "sleep", "trends", "factors", "entries_summary"],
    }
    r = client.post(f"{API}/reports/pdf", headers=user["headers"], json=body)
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content[:4] == b"%PDF"
    hist = client.get(f"{API}/reports/history", headers=user["headers"]).json()
    assert len(hist) == 1 and hist[0]["sections"] == body["sections"]
    bad = {**body, "end": (today - timedelta(days=20)).isoformat()}
    assert client.post(f"{API}/reports/pdf", headers=user["headers"], json=bad).status_code == 422


def test_reminder_next_occurrence_respects_days_pause_and_timezone():
    tz = ZoneInfo("Africa/Tunis")
    r = Reminder(kind="journal", title="x", time_of_day=time(20, 0), days_of_week=[1], enabled=True)  # Mondays
    now = datetime(2026, 11, 25, 12, 0, tzinfo=UTC)  # Wednesday
    nxt = next_occurrence(r, tz, now, None)
    assert nxt.isoweekday() == 1 and nxt.hour == 20 and nxt.tzinfo == tz
    paused = next_occurrence(r, tz, now, nxt.date())
    assert paused.date() == nxt.date() + timedelta(days=7)
    r.enabled = False
    assert next_occurrence(r, tz, now, None) is None


def test_reminder_crud_and_global_disable(client, user):
    h = user["headers"]
    r = client.post(
        f"{API}/reminders",
        headers=h,
        json={"kind": "sleep", "title": "Ma nuit", "time_of_day": "08:30", "days_of_week": [1, 2, 3, 4, 5]},
    )
    assert r.status_code == 201
    rem = r.json()
    assert rem["message"]  # gentle default message
    assert (
        client.post(
            f"{API}/reminders", headers=h, json={"kind": "spam", "title": "x", "time_of_day": "08:00"}
        ).status_code
        == 422
    )
    upd = client.patch(
        f"{API}/reminders/{rem['id']}", headers=h, json={"time_of_day": "09:00", "paused_until": "2030-01-01"}
    )
    assert upd.json()["time_of_day"] == "09:00:00" and upd.json()["paused_until"] == "2030-01-01"
    assert client.get(f"{API}/reminders/upcoming", headers=h).json() == []
    client.patch(f"{API}/reminders/{rem['id']}", headers=h, json={"clear_pause": True})
    assert len(client.get(f"{API}/reminders/upcoming", headers=h).json()) == 1
    client.patch(f"{API}/me/notification-preferences", headers=h, json={"enabled": False})
    assert client.get(f"{API}/reminders/upcoming", headers=h).json() == []


def test_wellness_library_and_progress(client, user):
    h = user["headers"]
    exercises = client.get(f"{API}/wellness/exercises", headers=h).json()
    assert len(exercises) >= 6
    assert {"breathing", "grounding", "sleep", "meditation", "mindfulness", "relaxation"} <= {
        e["category"] for e in exercises
    }
    slug = exercises[0]["slug"]
    assert (
        client.post(f"{API}/wellness/exercises/{slug}/complete", headers=h, json={"duration_seconds": 180}).status_code
        == 201
    )
    ex = client.get(f"{API}/wellness/exercises/{slug}", headers=h).json()
    assert ex["completed_count"] == 1
    prog = client.get(f"{API}/wellness/progress", headers=h).json()
    assert prog["total_sessions"] == 1 and prog["total_minutes"] == 3


def test_resources_save_and_admin_crud(client, user, db):
    h = user["headers"]
    resources = client.get(f"{API}/resources", headers=h).json()
    assert len({r["category"] for r in resources}) == 7
    slug = resources[0]["slug"]
    detail = client.get(f"{API}/resources/{slug}", headers=h).json()
    assert detail["sources"] and detail["review_status"] == "pending_review"
    client.put(f"{API}/resources/{slug}/save", headers=h)
    assert [r["slug"] for r in client.get(f"{API}/resources?saved=true", headers=h).json()] == [slug]
    client.delete(f"{API}/resources/{slug}/save", headers=h)
    assert client.get(f"{API}/resources?saved=true", headers=h).json() == []

    u = db.scalar(select(User))
    u.is_admin = True
    db.commit()
    body = {
        "slug": "nouvel-article",
        "title": "T",
        "summary": "S",
        "body": "B",
        "category": "mood_awareness",
        "is_published": True,
    }
    assert client.post(f"{API}/admin/resources", headers=h, json=body).status_code == 422  # no source
    body["sources"] = [{"title": "NHS", "url": "https://www.nhs.uk"}]
    created = client.post(f"{API}/admin/resources", headers=h, json=body)
    assert created.status_code == 201
    rid = created.json()["id"]
    upd = client.patch(
        f"{API}/admin/resources/{rid}", headers=h, json={"review_status": "approved", "reviewed_by": "Dr X"}
    )
    assert upd.json()["reviewed_at"] is not None
    assert client.delete(f"{API}/admin/resources/{rid}", headers=h).status_code == 204


def test_crisis_resources_come_only_from_the_verified_file(client):
    tn = client.get(f"{API}/safety/crisis-resources?country=TN").json()
    assert [e["phone"] for e in tn["emergency"]] == ["190", "198", "197"]  # SAMU first
    assert tn["emergency"][0]["service"] == "samu"
    assert tn["sources"] and tn["verified_at"]
    unknown = client.get(f"{API}/safety/crisis-resources?country=ZZ").json()
    assert unknown["country_known"] is False and unknown["emergency"] == [] and unknown["verified_contacts"] == []
    assert unknown["universal_guidance"] and unknown["directories"]
    assert {c["code"] for c in client.get(f"{API}/safety/countries").json()} == {"FR", "TN"}

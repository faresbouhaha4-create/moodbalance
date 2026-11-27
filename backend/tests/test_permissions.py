"""Cross-account isolation: a user must never read or modify another user's data."""

from datetime import UTC, datetime, timedelta

API = "/api/v1"


def _seed(client, h):
    now = datetime.now(UTC)
    mood = client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "note": "privé"}).json()
    sleep = client.post(
        f"{API}/sleep-records",
        headers=h,
        json={"bedtime": (now - timedelta(hours=9)).isoformat(), "wake_time": (now - timedelta(hours=1)).isoformat()},
    ).json()
    journal = client.post(f"{API}/journal/entries", headers=h, json={"content": "secret", "tags": ["perso"]}).json()
    reminder = client.post(
        f"{API}/reminders", headers=h, json={"kind": "journal", "title": "Écrire", "time_of_day": "20:00"}
    ).json()
    return mood, sleep, journal, reminder


def test_other_user_cannot_access_private_rows(client, user, other_user):
    mood, sleep, journal, reminder = _seed(client, user["headers"])
    h2 = other_user["headers"]
    checks = [
        ("get", f"/mood-entries/{mood['id']}", None),
        ("patch", f"/mood-entries/{mood['id']}", {"mood": 1}),
        ("delete", f"/mood-entries/{mood['id']}", None),
        ("get", f"/sleep-records/{sleep['id']}", None),
        ("delete", f"/sleep-records/{sleep['id']}", None),
        ("get", f"/journal/entries/{journal['id']}", None),
        ("patch", f"/journal/entries/{journal['id']}", {"content": "hack"}),
        ("delete", f"/journal/entries/{journal['id']}", None),
        ("delete", f"/journal/tags/{journal['tags'][0]['id']}", None),
        ("patch", f"/reminders/{reminder['id']}", {"enabled": False}),
        ("delete", f"/reminders/{reminder['id']}", None),
    ]
    for method, path, body in checks:
        kwargs = {"headers": h2}
        if body is not None:
            kwargs["json"] = body
        r = getattr(client, method)(f"{API}{path}", **kwargs)
        assert r.status_code == 404, f"{method} {path} -> {r.status_code}"

    # Listings only show own data
    for path in ("/mood-entries", "/sleep-records", "/journal/entries"):
        assert client.get(f"{API}{path}", headers=h2).json()["total"] == 0
    assert client.get(f"{API}/reminders", headers=h2).json() == []
    assert client.get(f"{API}/journal/tags", headers=h2).json() == []
    # Owner still sees everything intact
    assert client.get(f"{API}/journal/entries/{journal['id']}", headers=user["headers"]).json()["content"] == "secret"


def test_cannot_link_journal_to_someone_elses_mood(client, user, other_user):
    mood = client.post(f"{API}/mood-entries", headers=user["headers"], json={"mood": 5}).json()
    r = client.post(
        f"{API}/journal/entries", headers=other_user["headers"], json={"content": "x", "mood_entry_id": mood["id"]}
    )
    assert r.status_code == 404


def test_analytics_and_dashboard_are_scoped(client, user, other_user):
    _seed(client, user["headers"])
    dash = client.get(f"{API}/dashboard", headers=other_user["headers"]).json()
    assert dash["checkins_today"] == [] and dash["last_sleep"] is None
    overview = client.get(f"{API}/analytics/overview", headers=other_user["headers"]).json()
    assert overview["summary"]["days_with_mood"] == 0


def test_admin_routes_forbidden_for_regular_users(client, user):
    assert client.get(f"{API}/admin/resources", headers=user["headers"]).status_code == 403
    body = {"slug": "x-test", "title": "t", "summary": "s", "body": "b", "category": "mood_awareness"}
    assert client.post(f"{API}/admin/resources", headers=user["headers"], json=body).status_code == 403

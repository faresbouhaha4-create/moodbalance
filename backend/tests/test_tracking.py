from datetime import UTC, datetime, timedelta

from sqlalchemy import text

API = "/api/v1"


def _iso(dt):
    return dt.isoformat()


def test_mood_crud_with_emotions_and_factors(client, user):
    h = user["headers"]
    r = client.post(
        f"{API}/mood-entries",
        headers=h,
        json={
            "mood": 6,
            "energy": 8,
            "irritability": 3,
            "stress": 4,
            "factors": ["Travail", "travail ", "Sport"],
            "emotions": [{"name": "Calme", "intensity": 3}, {"name": "calme"}],
            "note": "Une note privée",
        },
    )
    assert r.status_code == 201, r.text
    entry = r.json()
    assert entry["factors"] == ["Travail", "travail", "Sport"] or "Sport" in entry["factors"]
    assert len(entry["emotions"]) == 1
    # several entries the same day
    client.post(f"{API}/mood-entries", headers=h, json={"mood": 4})
    page = client.get(f"{API}/mood-entries", headers=h).json()
    assert page["total"] == 2
    upd = client.patch(f"{API}/mood-entries/{entry['id']}", headers=h, json={"mood": 7, "emotions": [{"name": "Joie"}]})
    assert upd.json()["mood"] == 7 and upd.json()["emotions"][0]["name"] == "Joie"
    assert client.delete(f"{API}/mood-entries/{entry['id']}", headers=h).status_code == 204
    assert client.get(f"{API}/mood-entries/{entry['id']}", headers=h).status_code == 404


def test_mood_validation(client, user):
    h = user["headers"]
    assert client.post(f"{API}/mood-entries", headers=h, json={"mood": 11}).status_code == 422
    assert client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "stress": -1}).status_code == 422
    future = datetime.now(UTC) + timedelta(days=1)
    assert (
        client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "recorded_at": _iso(future)}).status_code == 422
    )
    assert (
        client.post(
            f"{API}/mood-entries", headers=h, json={"mood": 5, "recorded_at": "2026-01-01T10:00:00"}
        ).status_code
        == 422
    )


def test_sleep_duration_is_computed(client, user):
    h = user["headers"]
    wake = (datetime.now(UTC) - timedelta(hours=2)).replace(microsecond=0)
    bed = wake - timedelta(hours=7, minutes=30)
    r = client.post(
        f"{API}/sleep-records",
        headers=h,
        json={"bedtime": _iso(bed), "wake_time": _iso(wake), "quality": 4, "awakenings": 2, "comment": "ok"},
    )
    assert r.status_code == 201, r.text
    assert r.json()["duration_minutes"] == 450
    stats = client.get(f"{API}/sleep-records/stats?period=week", headers=h).json()
    assert stats["nights_recorded"] == 1 and stats["average_duration_minutes"] == 450


def test_sleep_validation(client, user):
    h = user["headers"]
    now = datetime.now(UTC)
    bad = {"bedtime": _iso(now - timedelta(hours=1)), "wake_time": _iso(now - timedelta(hours=3))}
    assert client.post(f"{API}/sleep-records", headers=h, json=bad).status_code == 422
    too_long = {"bedtime": _iso(now - timedelta(hours=30)), "wake_time": _iso(now - timedelta(hours=1))}
    assert client.post(f"{API}/sleep-records", headers=h, json=too_long).status_code == 422


def test_journal_crud_tags_search_and_mood_link(client, user):
    h = user["headers"]
    mood = client.post(f"{API}/mood-entries", headers=h, json={"mood": 5}).json()
    r = client.post(
        f"{API}/journal/entries",
        headers=h,
        json={
            "title": "Soirée",
            "content": "Promenade au bord de la mer",
            "tags": ["Famille", "Week-end"],
            "emotions": ["Gratitude"],
            "mood_entry_id": mood["id"],
        },
    )
    assert r.status_code == 201, r.text
    entry = r.json()
    assert {t["name"] for t in entry["tags"]} == {"Famille", "Week-end"}
    client.post(
        f"{API}/journal/entries", headers=h, json={"content": "Journée de travail chargée", "tags": ["famille"]}
    )
    assert len(client.get(f"{API}/journal/tags", headers=h).json()) == 2  # tag reused case-insensitively
    assert client.get(f"{API}/journal/entries?q=mer", headers=h).json()["total"] == 1
    assert client.get(f"{API}/journal/entries?q=gratitude", headers=h).json()["total"] == 1
    assert client.get(f"{API}/journal/entries?tag=Famille", headers=h).json()["total"] == 2
    upd = client.patch(
        f"{API}/journal/entries/{entry['id']}", headers=h, json={"content": "Modifié", "unlink_mood": True}
    )
    assert upd.json()["content"] == "Modifié" and upd.json()["mood_entry_id"] is None
    assert client.delete(f"{API}/journal/entries/{entry['id']}", headers=h).status_code == 204
    assert client.get(f"{API}/journal/entries", headers=h).json()["total"] == 1


def test_private_text_is_encrypted_at_rest(client, user, db):
    h = user["headers"]
    secret = "Ceci est un secret très personnel"
    client.post(f"{API}/journal/entries", headers=h, json={"title": "Titre intime", "content": secret})
    client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "note": secret})
    raw_journal = db.execute(text("SELECT title, content FROM journal_entries")).one()
    raw_note = db.execute(text("SELECT note FROM mood_entries")).scalar_one()
    assert secret not in raw_journal.content and "Titre intime" not in raw_journal.title
    assert secret not in raw_note
    # but readable through the API
    assert client.get(f"{API}/journal/entries", headers=h).json()["items"][0]["content"] == secret


def test_journal_content_never_logged(client, user):
    import logging

    records: list[str] = []

    class Collect(logging.Handler):
        def emit(self, record):
            records.append(record.getMessage())

    handler = Collect(level=logging.DEBUG)
    root = logging.getLogger()
    root.addHandler(handler)
    try:
        secret = "contenu-ultra-confidentiel-123"
        client.post(f"{API}/journal/entries", headers=user["headers"], json={"content": secret})
        client.get(f"{API}/journal/entries?q={secret}", headers=user["headers"])
    finally:
        root.removeHandler(handler)
    access = [r for r in records if "route=" in r]
    assert any("route=/api/v1/journal/entries" in r for r in access)
    assert all(secret not in r for r in access)
    assert all(user["tokens"]["access_token"] not in r for r in records)


def test_uvicorn_access_log_cannot_leak_query_strings():
    """uvicorn's default access line contains the full URL (e.g. ?q=<journal search>)."""
    import logging

    received: list[str] = []

    class Collect(logging.Handler):
        def emit(self, record):
            received.append(record.getMessage())

    access = logging.getLogger("uvicorn.access")
    handler = Collect()
    access.addHandler(handler)
    access.disabled = False  # simulate uvicorn re-enabling its logger after our config
    try:
        access.info('%s - "%s %s HTTP/%s" %d', "127.0.0.1", "GET", "/api/v1/journal/entries?q=secret", "1.1", 200)
    finally:
        access.removeHandler(handler)
        access.disabled = True
    assert received == []

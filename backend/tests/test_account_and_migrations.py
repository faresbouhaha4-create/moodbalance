import os
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, func, select

from alembic import command
from app.db.base import Base
from app.models import AuthSession, JournalEntry, JournalTag, MoodEntry, SleepRecord, User
from tests.conftest import PASSWORD

API = "/api/v1"
BACKEND = Path(__file__).resolve().parent.parent


def test_preferences_update_and_validation(client, user):
    h = user["headers"]
    r = client.patch(
        f"{API}/me/preferences",
        headers=h,
        json={
            "mood_scale_labels": {"0": "Très bas", "10": "Très haut"},
            "custom_emotions": ["Agité·e"],
            "onboarding_completed": True,
        },
    )
    assert r.status_code == 200 and r.json()["mood_scale_labels"]["0"] == "Très bas"
    assert client.patch(f"{API}/me/preferences", headers=h, json={"timezone": "Mars/Olympus"}).status_code == 422
    assert client.patch(f"{API}/me/preferences", headers=h, json={"hidden_metrics": ["weight"]}).status_code == 422


def test_consents_are_append_only(client, user):
    h = user["headers"]
    client.post(f"{API}/me/consents", headers=h, json={"consent_type": "product_analytics", "granted": False})
    consents = client.get(f"{API}/me/consents", headers=h).json()
    assert len(consents) == 3


def test_export_contains_all_user_data(client, user):
    h = user["headers"]
    client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "note": "n"})
    client.post(f"{API}/journal/entries", headers=h, json={"content": "mon texte"})
    data = client.get(f"{API}/me/export", headers=h).json()
    assert data["account"]["email"] == "alex@example.com"
    assert data["journal_entries"][0]["content"] == "mon texte"
    assert len(data["mood_entries"]) == 1 and len(data["consents"]) == 2


def test_account_deletion_removes_everything(client, user, other_user, db):
    h = user["headers"]
    now = datetime.now(UTC)
    client.post(f"{API}/mood-entries", headers=h, json={"mood": 5, "emotions": [{"name": "Calme"}]})
    client.post(
        f"{API}/sleep-records",
        headers=h,
        json={"bedtime": (now - timedelta(hours=8)).isoformat(), "wake_time": (now - timedelta(hours=1)).isoformat()},
    )
    client.post(f"{API}/journal/entries", headers=h, json={"content": "x", "tags": ["t"]})
    client.post(f"{API}/journal/entries", headers=other_user["headers"], json={"content": "keep me"})

    assert client.request("DELETE", f"{API}/me", headers=h, json={"password": "Wrong1Password"}).status_code == 400
    assert client.request("DELETE", f"{API}/me", headers=h, json={"password": PASSWORD}).status_code == 200
    assert client.get(f"{API}/me", headers=h).status_code == 401

    db.expire_all()
    assert db.scalar(select(func.count()).select_from(User)) == 1
    assert db.scalar(select(func.count()).select_from(MoodEntry)) == 0
    assert db.scalar(select(func.count()).select_from(SleepRecord)) == 0
    assert db.scalar(select(func.count()).select_from(JournalTag)) == 0
    assert db.scalar(select(func.count()).select_from(JournalEntry)) == 1  # other user's entry kept
    assert db.scalar(select(func.count()).select_from(AuthSession)) == 1


def test_health_and_security_headers(client):
    r = client.get("/health")
    assert r.json()["status"] == "ok"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["cache-control"] == "no-store"


@pytest.mark.skipif(bool(os.environ.get("TEST_DATABASE_URL")), reason="runs on a throwaway SQLite file")
def test_migrations_upgrade_and_match_models(tmp_path):
    url = f"sqlite:///{tmp_path / 'migrate.db'}"
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    cfg.attributes["url"] = url
    command.upgrade(cfg, "head")
    engine = create_engine(url)
    with engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    # Ignore SQLite-only noise; any table/column drift is a real failure
    structural = [d for d in diff if d[0] in ("add_table", "remove_table", "add_column", "remove_column")]
    assert structural == [], structural
    command.downgrade(cfg, "base")

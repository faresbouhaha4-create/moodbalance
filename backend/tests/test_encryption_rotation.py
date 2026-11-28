from cryptography.fernet import Fernet
from sqlalchemy import text

from app.core.config import get_settings
from app.core.security import reset_encryption_cache
from app.maintenance import encrypted_columns, rotate_encryption_key

API = "/api/v1"


def test_all_sensitive_columns_are_encrypted():
    cols = {(t.name, c) for t, c in encrypted_columns()}
    assert cols == {
        ("journal_entries", "title"),
        ("journal_entries", "content"),
        ("mood_entries", "note"),
        ("sleep_records", "comment"),
        ("support_plans", "warning_signs"),
        ("support_plans", "helpful_actions"),
        ("support_plans", "trusted_contacts"),
        ("support_plans", "care_agreements"),
        ("support_plans", "reminders_to_self"),
        ("support_plans", "safe_places"),
        ("support_plans", "alert_message"),
        ("trusted_contacts", "name"),
        ("trusted_contacts", "relationship_label"),
        ("trusted_contacts", "phone"),
        ("trusted_contacts", "email"),
        ("sos_alerts", "location"),
        ("sos_alerts", "personal_message"),
        ("sos_notifications", "recipient_label"),
        ("assistant_conversations", "title"),
        ("assistant_messages", "content"),
    }


def test_key_rotation_reencrypts_everything(client, user, db, monkeypatch):
    settings = get_settings()
    old, new = Fernet.generate_key().decode(), Fernet.generate_key().decode()
    monkeypatch.setattr(settings, "data_encryption_key", old)
    reset_encryption_cache()
    try:
        client.post(f"{API}/journal/entries", headers=user["headers"], json={"title": "T", "content": "texte privé"})
        client.post(f"{API}/mood-entries", headers=user["headers"], json={"mood": 4, "note": "note privée"})
        before = db.execute(text("SELECT content FROM journal_entries")).scalar_one()

        # Step 1: new key first, old key still accepted
        monkeypatch.setattr(settings, "data_encryption_key", f"{new},{old}")
        reset_encryption_cache()
        assert (
            client.get(f"{API}/journal/entries", headers=user["headers"]).json()["items"][0]["content"] == "texte privé"
        )

        # Step 2: rotate
        assert rotate_encryption_key(db) == 3
        after = db.execute(text("SELECT content FROM journal_entries")).scalar_one()
        assert after != before and "texte privé" not in after

        # Step 3: only the new key remains — data still readable
        monkeypatch.setattr(settings, "data_encryption_key", new)
        reset_encryption_cache()
        assert (
            client.get(f"{API}/journal/entries", headers=user["headers"]).json()["items"][0]["content"] == "texte privé"
        )
        assert client.get(f"{API}/mood-entries", headers=user["headers"]).json()["items"][0]["note"] == "note privée"
    finally:
        reset_encryption_cache()

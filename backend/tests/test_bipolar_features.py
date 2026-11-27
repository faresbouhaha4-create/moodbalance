from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select, text

from app.models import SupportPlan
from tests.conftest import PASSWORD

API = "/api/v1"
DIMS = {"anxiety": 6, "agitation": 7, "motivation": 3, "activity": 8, "impulsivity": 5}


def test_new_dimensions_are_stored_validated_and_exported(client, user):
    h = user["headers"]
    r = client.post(f"{API}/mood-entries", headers=h, json={"mood": 6, **DIMS})
    assert r.status_code == 201, r.text
    assert {k: r.json()[k] for k in DIMS} == DIMS
    assert client.post(f"{API}/mood-entries", headers=h, json={"mood": 6, "agitation": 11}).status_code == 422
    upd = client.patch(f"{API}/mood-entries/{r.json()['id']}", headers=h, json={"activity": 2})
    assert upd.json()["activity"] == 2 and upd.json()["anxiety"] == 6
    export = client.get(f"{API}/me/export", headers=h).json()
    assert export["mood_entries"][0]["impulsivity"] == 5


def test_checkin_dimensions_preference(client, user):
    h = user["headers"]
    prefs = client.get(f"{API}/me/preferences", headers=h).json()
    assert prefs["checkin_dimensions"] == ["energy", "stress", "irritability"]
    r = client.patch(
        f"{API}/me/preferences", headers=h, json={"checkin_dimensions": ["energy", "activity", "activity"]}
    )
    assert r.json()["checkin_dimensions"] == ["energy", "activity"]
    assert client.patch(f"{API}/me/preferences", headers=h, json={"checkin_dimensions": ["weight"]}).status_code == 422
    # new dimensions can be hidden from analytics too
    assert client.patch(f"{API}/me/preferences", headers=h, json={"hidden_metrics": ["impulsivity"]}).status_code == 200


def _days(client, h, days, sleep_hours, energy, start_offset):
    now = datetime.now(UTC)
    for d in range(start_offset + days - 1, start_offset - 1, -1):
        wake = (now - timedelta(days=d)).replace(hour=6, minute=0, second=0, microsecond=0)
        client.post(
            f"{API}/sleep-records",
            headers=h,
            json={"bedtime": (wake - timedelta(hours=sleep_hours)).isoformat(), "wake_time": wake.isoformat()},
        )
        client.post(
            f"{API}/mood-entries",
            headers=h,
            json={"recorded_at": wake.replace(hour=10).isoformat(), "mood": 5, "energy": energy, "activity": energy},
        )


def test_usual_comparison_is_descriptive_and_requires_data(client, user):
    h = user["headers"]
    _days(client, h, 3, 5, 8, 1)
    early = client.get(f"{API}/analytics/overview?days=30", headers=h).json()
    assert early["usual_comparison"]["enough_data"] is False
    assert early["usual_comparison"]["rows"] == []

    _days(client, h, 20, 8, 5, 8)  # usual habits: 8 h sleep, energy 5
    _days(client, h, 4, 5, 8, 4)  # recent week: shorter nights, more energy
    data = client.get(f"{API}/analytics/overview?days=30", headers=h).json()
    rows = {r["metric"]: r for r in data["usual_comparison"]["rows"]}
    assert rows["sleep"]["notable"] is True and rows["sleep"]["difference"] < 0
    assert rows["energy"]["notable"] is True and rows["energy"]["difference"] > 0
    assert rows["mood"]["notable"] is False
    ins = {i["id"]: i for i in data["insights"]}["changes_from_usual"]
    assert "que d'habitude" in ins["text"] and ins["caution"]
    blob = ins["text"].lower()
    for word in ("épisode", "manie", "hypomanie", "dépression", "rechute", "diagnostic"):
        assert word not in blob
    assert data["previous_period"]["start"] < data["start"]


def test_usual_comparison_respects_hidden_metrics(client, user):
    h = user["headers"]
    _days(client, h, 20, 8, 5, 8)
    _days(client, h, 4, 5, 8, 4)
    client.patch(f"{API}/me/preferences", headers=h, json={"hidden_metrics": ["sleep", "energy"]})
    data = client.get(f"{API}/analytics/overview?days=30", headers=h).json()
    metrics = {r["metric"] for r in data["usual_comparison"]["rows"]}
    assert "sleep" not in metrics and "energy" not in metrics


def test_support_plan_crud_encryption_and_isolation(client, user, other_user, db):
    h = user["headers"]
    empty = client.get(f"{API}/support-plan", headers=h).json()
    assert empty["exists"] is False and empty["warning_signs"] is None
    body = {
        "warning_signs": "Je dors moins de 5 h plusieurs nuits de suite",
        "helpful_actions": "Marcher le soir, couper les écrans",
        "trusted_contacts": "Sami",
        "care_agreements": "Appeler le cabinet si cela dure plus de 3 jours",
        "reminders_to_self": "  ",
    }
    r = client.put(f"{API}/support-plan", headers=h, json=body)
    assert r.status_code == 200 and r.json()["exists"] is True
    assert r.json()["reminders_to_self"] is None  # blank saved as empty
    raw = db.execute(text("SELECT warning_signs, care_agreements FROM support_plans")).one()
    assert "5 h" not in raw.warning_signs and "cabinet" not in raw.care_agreements
    # other user sees nothing of it
    assert client.get(f"{API}/support-plan", headers=other_user["headers"]).json()["exists"] is False
    assert client.get(f"{API}/me/export", headers=h).json()["support_plan"]["trusted_contacts"] == "Sami"
    assert client.delete(f"{API}/support-plan", headers=h).status_code == 204
    assert client.get(f"{API}/support-plan", headers=h).json()["exists"] is False


def test_support_plan_removed_with_account(client, user, db):
    h = user["headers"]
    client.put(f"{API}/support-plan", headers=h, json={"warning_signs": "x"})
    client.request("DELETE", f"{API}/me", headers=h, json={"password": PASSWORD})
    db.expire_all()
    assert db.scalar(select(func.count()).select_from(SupportPlan)) == 0


def test_dashboard_compares_last_night_with_usual(client, user):
    h = user["headers"]
    _days(client, h, 10, 8, 5, 2)
    _days(client, h, 1, 5, 5, 0)
    last = client.get(f"{API}/dashboard", headers=h).json()["last_sleep"]
    assert last["duration_minutes"] == 300 and last["usual_minutes"] == 480
    assert last["bedtime"] and last["wake_time"]


def test_dashboard_times_are_timezone_aware(client, user):
    client.post(f"{API}/mood-entries", headers=user["headers"], json={"mood": 5})
    dash = client.get(f"{API}/dashboard", headers=user["headers"]).json()
    recorded = dash["checkins_today"][0]["recorded_at"]
    assert recorded.endswith("+00:00") or recorded.endswith("Z")

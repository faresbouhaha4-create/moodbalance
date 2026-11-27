import re

import pytest

from app.services import notify_providers, safety, sos_service
from app.services.notify_providers import ProviderResult

API = "/api/v1"


class FakeProvider:
    def __init__(self, accept=True):
        self.accept = accept
        self.sent: list[tuple] = []

    def send(self, to, *args, **kwargs):
        self.sent.append((to, *args))
        if not self.accept:
            return ProviderResult(False, error="Refusé par le fournisseur SMS (500)")
        return ProviderResult(True, provider_message_id=f"SM{len(self.sent)}")


@pytest.fixture
def fakes(monkeypatch):
    sms, email = FakeProvider(), FakeProvider()
    monkeypatch.setitem(notify_providers.providers, "sms", sms)
    monkeypatch.setitem(notify_providers.providers, "email", email)
    monkeypatch.setattr(sos_service, "RETRY_DELAYS", [0, 0, 0])
    return {"sms": sms, "email": email}


def _token(text: str, kind: str) -> str:
    return re.search(rf"/sos/{kind}/([\w\-]+)", text).group(1)


def _accepted_contact(client, user, fakes, **overrides):
    body = {"name": "Sami", "relationship_label": "frère", "phone": "+216 20 123 456", "channels": ["sms"], **overrides}
    r = client.post(f"{API}/sos/contacts", headers=user["headers"], json=body)
    assert r.status_code == 201, r.text
    provider = fakes["sms"] if "sms" in body["channels"] else fakes["email"]
    token = _token(provider.sent[-1][-1], "consent")
    assert "J'accepte" in client.get(f"{API}/sos/consent/{token}").text
    client.post(f"{API}/sos/consent/{token}", data={"accept": "true"})
    return r.json()["id"]


# ---------------------------------------------------------------- crisis resources


def test_every_emergency_number_has_an_official_source_and_date():
    assert safety.validate() == []


def test_samu_is_the_medical_priority_and_never_notified_automatically(client):
    tn = client.get(f"{API}/safety/crisis-resources?country=TN").json()
    assert tn["medical_emergency"]["phone"] == "190"
    assert tn["medical_emergency"]["call_label"] == "Appeler le SAMU"
    assert tn["emergency_services_notified_automatically"] is False
    assert tn["call_notice"] and tn["no_phone_fallback"]


def test_numbers_depend_on_the_country(client):
    fr = client.get(f"{API}/safety/crisis-resources?country=FR").json()
    assert fr["medical_emergency"]["phone"] == "15"
    assert "190" not in {e["phone"] for e in fr["emergency"]}
    unknown = client.get(f"{API}/safety/crisis-resources?country=BR").json()
    assert unknown["medical_emergency"] is None and unknown["emergency"] == []  # never invented
    assert unknown["no_phone_fallback"] and unknown["universal_guidance"]


# ---------------------------------------------------------------- contacts & consent


def test_contact_needs_consent_before_any_alert(client, user, fakes):
    r = client.post(
        f"{API}/sos/contacts",
        headers=user["headers"],
        json={"name": "Lina", "phone": "+21620123456", "channels": ["sms"]},
    )
    assert r.json()["consent_status"] == "pending" and r.json()["can_be_alerted"] is False
    alert = client.post(f"{API}/sos/alerts", headers=user["headers"], json={"situation": "immediate_danger"}).json()
    assert alert["notifications"] == []
    assert alert["emergency_services_notified"] is False


def test_contact_validation(client, user, fakes):
    bad = client.post(
        f"{API}/sos/contacts", headers=user["headers"], json={"name": "X", "phone": "20123456", "channels": ["sms"]}
    )
    assert bad.status_code == 422  # needs the country code
    no_email = client.post(f"{API}/sos/contacts", headers=user["headers"], json={"name": "X", "channels": ["email"]})
    assert no_email.status_code == 422


def test_one_tap_alert_reaches_accepted_contacts_with_honest_statuses(client, user, fakes):
    assert client.patch(f"{API}/me/preferences", headers=user["headers"], json={"country": "TN"}).status_code == 200
    _accepted_contact(client, user, fakes)
    contacts = client.get(f"{API}/sos/contacts", headers=user["headers"]).json()
    assert contacts[0]["consent_status"] == "accepted" and contacts[0]["can_be_alerted"]

    r = client.post(f"{API}/sos/alerts", headers=user["headers"], json={"situation": "may_act"})
    assert r.status_code == 201
    alert = client.get(f"{API}/sos/alerts/{r.json()['id']}", headers=user["headers"]).json()
    [n] = alert["notifications"]
    assert n["status"] == "sent"  # accepted by the provider, not "delivered"
    sms_text = fakes["sms"].sent[-1][1]
    assert "190" in sms_text  # recipients are told which emergency number to call
    assert "MoodBalance ne les a pas prévenus" in sms_text  # never implies the SAMU was alerted
    assert alert["emergency_services_notified"] is False

    # Provider callback -> delivered; recipient click -> acknowledged
    client.post(f"{API}/sos/provider/sms-status?secret=wrong", data={"MessageSid": "SM2", "MessageStatus": "delivered"})
    assert (
        client.get(f"{API}/sos/alerts/{alert['id']}", headers=user["headers"]).json()["notifications"][0]["status"]
        == "sent"
    )
    from app.core.config import get_settings

    client.post(
        f"{API}/sos/provider/sms-status?secret={get_settings().sos_webhook_secret}",
        data={"MessageSid": "SM2", "MessageStatus": "delivered"},
    )
    assert (
        client.get(f"{API}/sos/alerts/{alert['id']}", headers=user["headers"]).json()["notifications"][0]["status"]
        == "delivered"
    )
    ack = _token(sms_text, "ack")
    client.get(f"{API}/sos/ack/{ack}")  # a link preview must not acknowledge
    assert (
        client.get(f"{API}/sos/alerts/{alert['id']}", headers=user["headers"]).json()["notifications"][0]["status"]
        == "delivered"
    )
    client.post(f"{API}/sos/ack/{ack}")
    assert (
        client.get(f"{API}/sos/alerts/{alert['id']}", headers=user["headers"]).json()["notifications"][0]["status"]
        == "acknowledged"
    )


def test_doctor_only_alert_and_failure_is_reported(client, user, fakes):
    _accepted_contact(client, user, fakes)
    _accepted_contact(client, user, fakes, name="Dr Ben Ali", kind="professional", phone="+21671000000")
    fakes["sms"].accept = False
    r = client.post(
        f"{API}/sos/alerts",
        headers=user["headers"],
        json={"situation": "immediate_danger", "include_professional": True, "contact_ids": []},
    )
    alert = client.get(f"{API}/sos/alerts/{r.json()['id']}", headers=user["headers"]).json()
    [n] = alert["notifications"]
    assert n["recipient_kind"] == "professional"
    assert n["status"] == "failed" and n["attempts"] == 3 and n["error"]

    fakes["sms"].accept = True
    client.post(f"{API}/sos/alerts/{alert['id']}/retry", headers=user["headers"])
    assert (
        client.get(f"{API}/sos/alerts/{alert['id']}", headers=user["headers"]).json()["notifications"][0]["status"]
        == "sent"
    )


def test_alerts_and_contacts_are_private(client, user, other_user, fakes):
    cid = _accepted_contact(client, user, fakes)
    aid = client.post(f"{API}/sos/alerts", headers=user["headers"], json={"situation": "contact_trusted"}).json()["id"]
    assert client.get(f"{API}/sos/alerts/{aid}", headers=other_user["headers"]).status_code == 404
    assert client.delete(f"{API}/sos/contacts/{cid}", headers=other_user["headers"]).status_code == 404
    assert client.get(f"{API}/sos/contacts", headers=other_user["headers"]).json() == []


def test_alert_rate_limit_still_points_to_emergency_call(client, user, fakes):
    for _ in range(5):
        client.post(f"{API}/sos/alerts", headers=user["headers"], json={"situation": "immediate_danger"})
    r = client.post(f"{API}/sos/alerts", headers=user["headers"], json={"situation": "immediate_danger"})
    assert r.status_code == 429 and "appeler les secours" in r.json()["detail"]

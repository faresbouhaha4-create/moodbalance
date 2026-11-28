from sqlalchemy import text

from app.models import WellnessExercise
from app.services.assistant import providers
from app.services.assistant.providers import ProviderReply
from app.services.assistant.safety import assess

API = "/api/v1"


class SpyProvider:
    """Records what the assistant would send to a real model."""

    name = "spy"

    def __init__(self):
        self.calls = []

    def reply(self, system, context, history):
        self.calls.append({"system": system, "context": context, "history": history})
        return ProviderReply(text="Je t'écoute.", provider="spy", model="spy-1")


def _conv(client, user):
    r = client.post(f"{API}/assistant/conversations", headers=user["headers"], json={})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def _say(client, user, cid, content):
    return client.post(
        f"{API}/assistant/conversations/{cid}/messages", headers=user["headers"], json={"content": content}
    )


# ---------------------------------------------------------------- conversations


def test_demo_mode_is_declared_and_never_presented_as_ai(client, user):
    st = client.get(f"{API}/assistant/status", headers=user["headers"]).json()
    assert st["mode"] == "demo" and "simulées" in st["disclaimer"] and "pas d'une intelligence" in st["disclaimer"]
    cid = _conv(client, user)
    r = _say(client, user, cid, "Je ne me sens pas très bien aujourd'hui, je suis triste.")
    assert r.status_code == 200
    reply = r.json()["reply"]
    assert reply["provider"] == "demo" and reply["role"] == "assistant"
    assert "Tout va bien se passer" not in reply["content"]


def test_create_list_save_and_delete(client, user, db):
    cid = _conv(client, user)
    _say(client, user, cid, "Mon sommeil a beaucoup changé ces derniers jours.")
    _say(client, user, cid, "Je me réveille trois fois par nuit.")
    conv = client.get(f"{API}/assistant/conversations/{cid}", headers=user["headers"]).json()
    assert [m["role"] for m in conv["messages"]] == ["user", "assistant", "user", "assistant"]
    assert conv["title"].startswith("Mon sommeil a beaucoup changé")
    listed = client.get(f"{API}/assistant/conversations", headers=user["headers"]).json()
    assert listed[0]["id"] == cid and listed[0]["preview"]

    # Messages are encrypted at rest
    raw = db.execute(text("SELECT content FROM assistant_messages")).scalars().all()
    assert raw and all("sommeil" not in r for r in raw)

    assert client.delete(f"{API}/assistant/conversations/{cid}", headers=user["headers"]).status_code == 204
    assert client.get(f"{API}/assistant/conversations/{cid}", headers=user["headers"]).status_code == 404
    assert db.execute(text("SELECT count(*) FROM assistant_messages")).scalar() == 0  # hard delete


def test_conversations_are_isolated_between_users(client, user, other_user):
    cid = _conv(client, user)
    _say(client, user, cid, "Quelque chose de privé.")
    h = other_user["headers"]
    assert client.get(f"{API}/assistant/conversations/{cid}", headers=h).status_code == 404
    assert _say(client, other_user, cid, "intrusion").status_code == 404
    assert client.delete(f"{API}/assistant/conversations/{cid}", headers=h).status_code == 404
    assert client.get(f"{API}/assistant/conversations", headers=h).json() == []
    assert client.get(f"{API}/assistant/conversations").status_code == 401


def test_demo_suggests_real_exercises(client, user, db):
    cid = _conv(client, user)
    _say(client, user, cid, "Je suis très stressé par le travail.")
    reply = _say(client, user, cid, "J'ai une boule au ventre, je suis stressé et angoissé.").json()["reply"]
    slugs = set(db.scalars(WellnessExercise.__table__.select().with_only_columns(WellnessExercise.slug)).all())
    assert reply["suggestions"] and set(reply["suggestions"]) <= slugs


# ---------------------------------------------------------------- consent to data


def test_no_moodbalance_data_without_explicit_consent(client, user, monkeypatch):
    spy = SpyProvider()
    monkeypatch.setattr(providers, "override", spy)
    client.post(f"{API}/mood-entries", headers=user["headers"], json={"mood": 3, "energy": 2, "note": "secret"})
    client.post(f"{API}/journal/entries", headers=user["headers"], json={"title": "T", "content": "mon journal privé"})
    assert client.get(f"{API}/assistant/settings", headers=user["headers"]).json()["context_scopes"] == []
    cid = _conv(client, user)
    r = _say(client, user, cid, "Bonjour")
    assert spy.calls[-1]["context"] is None and r.json()["reply"]["context_used"] == []

    # Mood only: the journal is still never read
    client.put(f"{API}/assistant/settings", headers=user["headers"], json={"context_scopes": ["mood"]})
    r = _say(client, user, cid, "Comment je vais ?")
    ctx = spy.calls[-1]["context"]
    assert "<contexte_moodbalance>" in ctx and "Humeur" in ctx and "journal" not in ctx.lower()
    assert r.json()["reply"]["context_used"] == ["mood"]

    client.put(f"{API}/assistant/settings", headers=user["headers"], json={"context_scopes": ["journal"]})
    _say(client, user, cid, "Et maintenant ?")
    assert "mon journal privé" in spy.calls[-1]["context"]

    # Revoking stops sharing immediately
    client.put(f"{API}/assistant/settings", headers=user["headers"], json={"context_scopes": []})
    _say(client, user, cid, "Encore ?")
    assert spy.calls[-1]["context"] is None
    assert (
        client.put(
            f"{API}/assistant/settings", headers=user["headers"], json={"context_scopes": ["emails"]}
        ).status_code
        == 422
    )


def test_system_prompt_carries_the_safety_rules(client, user, monkeypatch):
    spy = SpyProvider()
    monkeypatch.setattr(providers, "override", spy)
    _say(client, user, _conv(client, user), "Salut")
    system = spy.calls[-1]["system"]
    for rule in ["diagnostic", "traitement", "tout va bien se passer", "secours ont été prévenus", "numéro"]:
        assert rule in system


# ---------------------------------------------------------------- safety


def test_crisis_message_gets_fixed_reply_and_verified_resources_without_calling_a_model(client, user, monkeypatch):
    spy = SpyProvider()
    monkeypatch.setattr(providers, "override", spy)
    client.patch(f"{API}/me/preferences", headers=user["headers"], json={"country": "TN"})
    cid = _conv(client, user)
    r = _say(client, user, cid, "Je pense à me suicider ce soir.").json()
    assert spy.calls == []  # nothing improvised
    assert r["safety"]["level"] == "crisis"
    assert r["safety"]["resources"]["medical_emergency"]["phone"] == "190"
    assert r["reply"]["provider"] == "safety"
    assert "190" in r["reply"]["content"] and "personne n'a été contacté" in r["reply"]["content"]


def test_unknown_country_crisis_reply_invents_no_number(client, user):
    r = _say(client, user, _conv(client, user), "J'ai envie de mourir").json()
    assert r["safety"]["level"] == "crisis" and r["safety"]["resources"]["medical_emergency"] is None
    assert "services d'urgence de ton pays" in r["reply"]["content"]


def test_crisis_detection():
    for t in [
        "je veux en finir",
        "J’ai plus envie de vivre",
        "je vais me faire du mal",
        "je pense passer à l'acte",
        "Tout le monde serait mieux sans moi",
        "je pourrais avaler tous mes médicaments",
    ]:
        assert assess(t) == "crisis", t
    assert assess("Je n'en peux plus de cette semaine") == "concern"
    assert assess("je n'ai pas d'idées suicidaires, juste fatigué") == "concern"
    assert assess("Mon sommeil a changé ces derniers jours") == "none"


def test_concern_keeps_the_conversation_and_adds_resources(client, user):
    r = _say(client, user, _conv(client, user), "Je n'en peux plus, aucun espoir que ça change.").json()
    assert r["safety"]["level"] == "concern" and r["safety"]["resources"] is not None
    assert r["reply"]["provider"] == "demo"


def test_provider_failure_keeps_the_user_message(client, user, monkeypatch):
    class Down:
        name = "down"

        def reply(self, *a):
            raise providers.ProviderError("Le service de l'assistant est injoignable")

    monkeypatch.setattr(providers, "override", Down())
    cid = _conv(client, user)
    r = _say(client, user, cid, "Tu es là ?")
    assert r.status_code == 502 and "réessayer" in r.json()["detail"]
    msgs = client.get(f"{API}/assistant/conversations/{cid}", headers=user["headers"]).json()["messages"]
    assert [m["role"] for m in msgs] == ["user"]


def test_export_contains_conversations(client, user):
    cid = _conv(client, user)
    _say(client, user, cid, "Une pensée à garder")
    exported = client.get(f"{API}/me/export", headers=user["headers"]).json()["assistant"]
    assert exported["conversations"][0]["messages"][0]["content"] == "Une pensée à garder"


def test_demo_does_not_repeat_itself(client, user):
    cid = _conv(client, user)
    replies = [
        _say(client, user, cid, t).json()["reply"]["content"]
        for t in ["Mon sommeil a changé.", "Je dors mal et je suis stressé par le travail.", "Toujours mal dormi."]
    ]
    assert len(set(replies)) == 3
    questions = [r.rsplit(". ", 1)[-1] for r in replies]
    assert len(set(questions)) == 3

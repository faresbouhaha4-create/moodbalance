from datetime import timedelta

import jwt
from sqlalchemy import select

from app.core.config import get_settings
from app.core.security import utcnow
from app.models import AuthSession, ConsentRecord, User
from app.services import auth_service
from tests.conftest import CONSENTS, PASSWORD, auth_headers, register

API = "/api/v1"


def test_register_creates_user_prefs_and_consents(client, db):
    tokens = register(client)
    assert tokens["token_type"] == "bearer"
    user = db.scalar(select(User))
    assert user.email == "alex@example.com"
    assert user.password_hash != PASSWORD and user.password_hash.startswith("$argon2id$")
    consents = db.scalars(select(ConsentRecord)).all()
    assert {c.consent_type for c in consents} == {"terms", "wellbeing_data_processing"}
    me = client.get(f"{API}/me", headers=auth_headers(tokens)).json()
    assert me["display_name"] == "Alex"
    prefs = client.get(f"{API}/me/preferences", headers=auth_headers(tokens)).json()
    assert prefs["timezone"] == "Africa/Tunis"


def test_register_requires_consent(client):
    r = client.post(
        f"{API}/auth/register",
        json={
            "email": "a@example.com",
            "password": PASSWORD,
            "display_name": "A",
            "consents": [{"consent_type": "terms", "granted": True}],
        },
    )
    assert r.status_code == 422


def test_register_rejects_weak_password_and_duplicates(client):
    r = client.post(
        f"{API}/auth/register",
        json={"email": "a@example.com", "password": "short", "display_name": "A", "consents": CONSENTS},
    )
    assert r.status_code == 422
    register(client, email="Dup@Example.com")
    r = client.post(
        f"{API}/auth/register",
        json={"email": "dup@example.com", "password": PASSWORD, "display_name": "B", "consents": CONSENTS},
    )
    assert r.status_code == 409


def test_login_success_and_generic_failure(client):
    register(client)
    ok = client.post(f"{API}/auth/login", json={"email": "ALEX@example.com", "password": PASSWORD})
    assert ok.status_code == 200
    wrong = client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": "Wrong1Password"})
    unknown = client.post(f"{API}/auth/login", json={"email": "nobody@example.com", "password": "Wrong1Password"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()  # no user enumeration


def test_account_lockout_after_repeated_failures(client):
    register(client)
    for _ in range(auth_service.MAX_FAILED_LOGINS):
        client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": "Wrong1Password"})
    r = client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": PASSWORD})
    assert r.status_code == 423


def test_protected_routes_require_valid_token(client):
    assert client.get(f"{API}/me").status_code == 401
    assert client.get(f"{API}/me", headers={"Authorization": "Bearer garbage"}).status_code == 401
    forged = jwt.encode({"sub": "x", "type": "access"}, "not-the-key", algorithm="HS256")
    assert client.get(f"{API}/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_expired_access_token_is_rejected(client, user):
    payload = jwt.decode(user["tokens"]["access_token"], options={"verify_signature": False})
    payload["exp"] = int((utcnow() - timedelta(minutes=1)).timestamp())
    expired = jwt.encode(payload, get_settings().secret_key, algorithm="HS256")
    assert client.get(f"{API}/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401


def test_refresh_rotation_and_reuse_detection(client, user):
    old = user["tokens"]["refresh_token"]
    r = client.post(f"{API}/auth/refresh", json={"refresh_token": old})
    assert r.status_code == 200
    new = r.json()
    assert new["refresh_token"] != old
    # Old token no longer valid
    assert client.post(f"{API}/auth/refresh", json={"refresh_token": old}).status_code == 401
    # New access token works
    assert client.get(f"{API}/me", headers=auth_headers(new)).status_code == 200


def test_replayed_revoked_refresh_token_revokes_all_sessions(client, user, db):
    second = client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": PASSWORD}).json()
    client.post(f"{API}/auth/logout", headers=user["headers"])
    # Replaying the logged-out session's refresh token kills every session
    assert (
        client.post(f"{API}/auth/refresh", json={"refresh_token": user["tokens"]["refresh_token"]}).status_code == 401
    )
    assert client.get(f"{API}/me", headers=auth_headers(second)).status_code == 401


def test_expired_session_is_rejected(client, user, db):
    session = db.scalar(select(AuthSession))
    session.expires_at = utcnow() - timedelta(seconds=1)
    db.commit()
    assert client.get(f"{API}/me", headers=user["headers"]).status_code == 401
    assert (
        client.post(f"{API}/auth/refresh", json={"refresh_token": user["tokens"]["refresh_token"]}).status_code == 401
    )


def test_logout_revokes_access_immediately(client, user):
    assert client.post(f"{API}/auth/logout", headers=user["headers"]).status_code == 200
    assert client.get(f"{API}/me", headers=user["headers"]).status_code == 401


def test_password_reset_flow(client, db, user):
    r = client.post(f"{API}/auth/forgot-password", json={"email": "nobody@example.com"})
    generic = r.json()
    token = auth_service.forgot_password(db, "alex@example.com")
    assert token
    assert client.post(f"{API}/auth/forgot-password", json={"email": "alex@example.com"}).json() == generic
    r = client.post(f"{API}/auth/reset-password", json={"token": token, "new_password": "BrandNew1Pass"})
    assert r.status_code == 200
    # token single use
    r = client.post(f"{API}/auth/reset-password", json={"token": token, "new_password": "BrandNew2Pass"})
    assert r.status_code == 400
    # existing sessions revoked, new password works
    assert client.get(f"{API}/me", headers=user["headers"]).status_code == 401
    assert (
        client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": "BrandNew1Pass"}).status_code
        == 200
    )


def test_change_password_keeps_current_session_only(client, user):
    other = client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": PASSWORD}).json()
    r = client.post(
        f"{API}/auth/change-password",
        headers=user["headers"],
        json={"current_password": PASSWORD, "new_password": "Another1Pass"},
    )
    assert r.status_code == 200
    assert client.get(f"{API}/me", headers=user["headers"]).status_code == 200
    assert client.get(f"{API}/me", headers=auth_headers(other)).status_code == 401


def test_sessions_list_and_revoke(client, user):
    other = client.post(
        f"{API}/auth/login", json={"email": "alex@example.com", "password": PASSWORD, "device_name": "Tablet"}
    ).json()
    sessions = client.get(f"{API}/me/sessions", headers=user["headers"]).json()
    assert len(sessions) == 2 and sum(s["current"] for s in sessions) == 1
    tablet = next(s for s in sessions if s["device_name"] == "Tablet")
    assert client.delete(f"{API}/me/sessions/{tablet['id']}", headers=user["headers"]).status_code == 200
    assert client.get(f"{API}/me", headers=auth_headers(other)).status_code == 401


def test_rate_limit_on_auth(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "rate_limit_auth_per_minute", 3)
    codes = [
        client.post(f"{API}/auth/login", json={"email": "x@example.com", "password": "Wrong1Password"}).status_code
        for _ in range(5)
    ]
    assert codes[-1] == 429


def test_locked_account_does_not_reveal_existence(client):
    register(client)
    for _ in range(auth_service.MAX_FAILED_LOGINS):
        client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": "Wrong1Password"})
    locked_wrong = client.post(f"{API}/auth/login", json={"email": "alex@example.com", "password": "Wrong1Password"})
    unknown = client.post(f"{API}/auth/login", json={"email": "nobody@example.com", "password": "Wrong1Password"})
    assert locked_wrong.status_code == unknown.status_code == 401
    assert locked_wrong.json() == unknown.json()

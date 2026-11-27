from datetime import timedelta

from sqlalchemy import select

from app.core.security import utcnow
from app.models import EmailVerificationCode, User
from app.services import auth_service

API = "/api/v1"


def _user(db):
    return db.scalar(select(User).where(User.email == "alex@example.com"))


def test_code_sent_at_registration_and_confirmable(client, user, db):
    assert db.scalar(select(EmailVerificationCode)) is not None  # sent on register
    code = auth_service.send_verification_code(db, _user(db))  # a fresh code invalidates the previous one
    assert client.get(f"{API}/me", headers=user["headers"]).json()["email_verified"] is False
    r = client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": code})
    assert r.status_code == 200
    assert client.get(f"{API}/me", headers=user["headers"]).json()["email_verified"] is True


def test_previous_codes_are_invalidated(client, user, db):
    first = auth_service.send_verification_code(db, _user(db))
    auth_service.send_verification_code(db, _user(db))
    r = client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": first})
    assert r.status_code == 400


def test_code_burned_after_too_many_attempts(client, user, db):
    code = auth_service.send_verification_code(db, _user(db))
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(auth_service.MAX_CODE_ATTEMPTS):
        assert (
            client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": wrong}).status_code
            == 400
        )
    # even the right code no longer works
    assert (
        client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": code}).status_code == 400
    )


def test_expired_code_rejected(client, user, db):
    code = auth_service.send_verification_code(db, _user(db))
    rec = db.scalar(select(EmailVerificationCode).where(EmailVerificationCode.used_at.is_(None)))
    rec.expires_at = utcnow() - timedelta(seconds=1)
    db.commit()
    assert (
        client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": code}).status_code == 400
    )


def test_code_is_stored_hashed_and_requires_auth(client, user, db):
    code = auth_service.send_verification_code(db, _user(db))
    rows = db.scalars(select(EmailVerificationCode)).all()
    assert all(code not in r.code_hash for r in rows)
    assert client.post(f"{API}/auth/verify-email/confirm", json={"code": code}).status_code == 401
    assert (
        client.post(f"{API}/auth/verify-email/confirm", headers=user["headers"], json={"code": "12ab"}).status_code
        == 422
    )


def test_request_endpoint(client, user):
    r = client.post(f"{API}/auth/verify-email/request", headers=user["headers"])
    assert r.status_code == 200

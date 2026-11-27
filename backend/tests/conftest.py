import os

# Must be set before the app is imported.
os.environ.setdefault("ENVIRONMENT", "test")
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite:///./test_moodbalance.db")
os.environ.setdefault("RATE_LIMIT_AUTH_PER_MINUTE", "1000")

import pytest
from fastapi.testclient import TestClient

from app.core import rate_limit
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.main import app
from app.seed import seed_content

PASSWORD = "Sup3rSecretPass"
CONSENTS = [
    {"consent_type": "terms", "granted": True},
    {"consent_type": "wellbeing_data_processing", "granted": True},
]


@pytest.fixture(autouse=True)
def _db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as s:
        seed_content(s)
    rate_limit.backend().reset()
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture
def db():
    with SessionLocal() as s:
        yield s


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def register(client, email="alex@example.com", name="Alex", tz="Africa/Tunis"):
    r = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": PASSWORD, "display_name": name, "timezone": tz, "consents": CONSENTS},
    )
    assert r.status_code == 201, r.text
    return r.json()


def auth_headers(tokens):
    return {"Authorization": f"Bearer {tokens['access_token']}"}


@pytest.fixture
def user(client):
    tokens = register(client)
    return {"tokens": tokens, "headers": auth_headers(tokens)}


@pytest.fixture
def other_user(client):
    tokens = register(client, email="sam@example.com", name="Sam")
    return {"tokens": tokens, "headers": auth_headers(tokens)}

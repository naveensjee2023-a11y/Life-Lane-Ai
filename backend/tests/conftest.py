import os
from pathlib import Path

TEST_DB = Path(__file__).resolve().parent.parent / "test_lifelane.db"
if TEST_DB.exists():
    TEST_DB.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["SECRET_KEY"] = "test-secret-key-for-lifelane-tests"

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def tokens(client):
    output = {}
    for role, email in {
        "admin": "admin@lifelane.ai",
        "driver": "driver@lifelane.ai",
        "traffic": "traffic@lifelane.ai",
        "hospital_admin": "hospital@lifelane.ai",
        "doctor": "doctor@lifelane.ai",
        "nurse": "nurse@lifelane.ai",
        "doctor2": "doctor2@lifelane.ai",
        "nurse2": "nurse2@lifelane.ai",
    }.items():
        response = client.post("/api/auth/login", json={"email": email, "password": "Demo@123"})
        assert response.status_code == 200, response.text
        output[role] = response.json()["access_token"]
    return output


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}

import pytest
from fastapi.testclient import TestClient

from app.cli import create_owner
from app.core.rate_limit import attempts
from app.db.session import get_db
from app.main import app

PASSWORD = "correct-horse-battery"


@pytest.fixture
def client(db):
    attempts.clear()
    create_owner(db, "owner", "o@example.com", PASSWORD)
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app, base_url="https://testserver")
    app.dependency_overrides.clear()


def sign_in(client, password=PASSWORD):
    body = {"username": "owner", "password": password}
    return client.post("/api/v1/auth/login", json=body)


def test_login_refresh_logout(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    token = sign_in(client).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200 and "password_hash" not in me.json()
    assert client.post("/api/v1/auth/refresh").status_code == 200
    old_cookie = client.cookies["refresh_token"]
    assert client.post("/api/v1/auth/logout", headers=headers).status_code == 204
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    client.cookies.set("refresh_token", old_cookie)
    assert client.post("/api/v1/auth/refresh").status_code == 401


def test_password_change(client):
    headers = {"Authorization": f"Bearer {sign_in(client).json()['access_token']}"}
    body = {"current_password": PASSWORD, "new_password": "another-long-password"}
    response = client.post("/api/v1/auth/password", json=body, headers=headers)
    assert response.status_code == 204
    assert sign_in(client).status_code == 401
    assert sign_in(client, "another-long-password").status_code == 200


def test_rate_limit(client):
    codes = [sign_in(client, "wrong").status_code for _ in range(6)]
    assert codes == [401] * 5 + [429]


def test_only_one_owner(client, db):
    with pytest.raises(ValueError):
        create_owner(db, "two", "t@example.com", PASSWORD)

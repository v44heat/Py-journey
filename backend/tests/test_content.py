import pytest
from fastapi.testclient import TestClient

from app.cli import create_owner
from app.core.security import create_token
from app.db.session import get_db
from app.main import app
from app.models import ExerciseProgress, User


@pytest.fixture
def setup(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    other = User(username="other", email="x@example.com", password_hash="x")
    db.add(other)
    db.commit()
    app.dependency_overrides[get_db] = lambda: db

    def client(who):
        headers = {"Authorization": f"Bearer {create_token(who.id, 0, 'access')}"}
        return TestClient(app, base_url="http://testserver/api/v1", headers=headers)

    yield client(user), client(other), user
    app.dependency_overrides.clear()


def test_crud_ownership_and_history(setup, db):
    me, other, user = setup

    def add(path, **body):
        response = me.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()["id"]

    p = add("/programmes", title="SQL", slug="sql", duration_days=1)
    stage = add(f"/programmes/{p}/stages", title="S", stage_number=1)
    day = add(f"/stages/{stage}/days", title="D", day_number=1)
    ex = add(f"/days/{day}/exercises", title="E", exercise_number=1)
    assert me.get(f"/programmes/{p}").json()["total_exercises"] == 1
    assert me.patch(f"/exercises/{ex}", json={"title": "New"}).json()["title"] == "New"
    assert me.patch(f"/exercises/{ex}", json={"title": None}).status_code == 422
    for path in (
        f"/programmes/{p}",
        f"/stages/{stage}",
        f"/days/{day}",
        f"/exercises/{ex}",
    ):
        assert other.delete(path).status_code == 404
    assert (
        other.post(
            f"/days/{day}/exercises", json={"title": "x", "exercise_number": 2}
        ).status_code
        == 404
    )

    db.add(ExerciseProgress(user_id=user.id, exercise_id=ex))
    db.commit()
    assert me.delete(f"/programmes/{p}").status_code == 409
    db.rollback()
    assert me.patch(f"/programmes/{p}", json={"status": "ARCHIVED"}).status_code == 200


def test_delete_updates_total(setup):
    me, _, _ = setup
    p = me.post(
        "/programmes", json={"title": "A", "slug": "a", "duration_days": 1}
    ).json()["id"]
    st = me.post(
        f"/programmes/{p}/stages", json={"title": "S", "stage_number": 1}
    ).json()["id"]
    day = me.post(f"/stages/{st}/days", json={"title": "D", "day_number": 1}).json()[
        "id"
    ]
    me.post(f"/days/{day}/exercises", json={"title": "E", "exercise_number": 1})
    assert me.delete(f"/stages/{st}").status_code == 204
    assert me.get(f"/programmes/{p}").json()["total_exercises"] == 0

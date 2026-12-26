from sqlalchemy import func, select

from app.api.v1.endpoints.programmes import get_programme
from app.cli import create_owner
from app.models import Exercise, Stage
from app.seed import seed


def test_seed_is_complete_and_repeatable(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = seed(db, user.id)
    seed(db, user.id)
    assert programme.total_exercises == 200
    assert db.scalar(select(func.count(Stage.id))) == 10
    assert db.scalar(select(func.count(Exercise.id))) == 200
    days = [
        d for s in get_programme(programme.id, user, db)["stages"] for d in s["days"]
    ]
    assert [d["day_number"] for d in days] == list(range(1, 101))
    assert all(len(d["exercises"]) == 2 for d in days)

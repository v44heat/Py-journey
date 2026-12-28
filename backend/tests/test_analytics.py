from datetime import date

from app.api.v1.endpoints.analytics import analytics
from app.api.v1.endpoints.progress import ProgressIn, save_progress
from app.cli import create_owner
from app.seed import seed
from app.services.streaks import streaks


def test_streaks_handle_missed_days():
    days = {date(2026, 1, n) for n in (1, 2, 3, 6, 7)}
    assert streaks(days, date(2026, 1, 8)) == (2, 3)
    assert streaks(days, date(2026, 1, 9)) == (0, 3)
    assert streaks(set(), date(2026, 1, 9)) == (0, 0)


def test_statistics_match_records(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = seed(db, user.id)
    first = analytics(programme.id, user, db)["upcoming"][0]
    save_progress(first["id"], ProgressIn(status="COMPLETED"), user, db)
    data = analytics(programme.id, user, db, tz="Africa/Nairobi")
    assert data["current_streak"] == 1
    assert data["progress"]["completed"] == 1
    assert data["activity"][0]["completed"] == 1
    assert data["upcoming"][0]["id"] != first["id"]

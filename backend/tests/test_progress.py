from app.api.v1.endpoints.progress import (
    ProgressIn,
    day_detail,
    roadmap,
    save_progress,
)
from app.cli import create_owner
from app.seed import seed


def test_exercises_are_tracked_independently(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = seed(db, user.id)
    day = roadmap(programme.id, user, db)["stages"][0]["days"][0]
    first, second = day_detail(day["id"], user, db)["exercises"]

    body = ProgressIn(status="COMPLETED", remarks="done")
    saved = save_progress(first["id"], body, user, db)
    assert day_detail(day["id"], user, db)["percent"] == 50

    revised = save_progress(first["id"], ProgressIn(status="NEEDS_REVISION"), user, db)
    assert revised["remarks"] == "done"
    assert revised["completed_at"] == saved["completed_at"]

    save_progress(first["id"], ProgressIn(status="COMPLETED"), user, db)
    save_progress(second["id"], ProgressIn(status="COMPLETED"), user, db)
    result = roadmap(programme.id, user, db)
    assert (result["completed"], result["total"], result["percent"]) == (2, 200, 1)
    assert result["stages"][0]["days"][0]["percent"] == 100
    assert result["stages"][0]["percent"] == 10

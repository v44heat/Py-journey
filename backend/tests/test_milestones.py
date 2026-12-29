from zoneinfo import ZoneInfo

from app.api.v1.endpoints import milestones as m
from app.api.v1.endpoints.progress import ProgressIn, roadmap, save_progress
from app.cli import create_owner
from app.seed import seed
from app.services.achievements import check


def test_unlock_once_and_revision_keeps_notes(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = seed(db, user.id)
    zone = ZoneInfo("UTC")
    assert check(db, user.id, zone) == []

    day = roadmap(programme.id, user, db)["stages"][0]["days"][0]
    exercise = m.owned(db, user, m.ChallengeDay, day["id"]).exercises[0]
    body = ProgressIn(status="NEEDS_REVISION", remarks="hard")
    save_progress(exercise.id, body, user, db)
    assert check(db, user.id, zone) == []
    assert len(m.revision(user, db)["due"]) == 1

    review = m.ReviewIn(note="got it", outcome="COMPLETED")
    assert m.review(exercise.id, review, user, db)["remarks"] == "hard"
    assert check(db, user.id, zone) == ["First Exercise"]
    assert check(db, user.id, zone) == []
    data = m.revision(user, db)
    assert data["due"] == [] and data["history"][0]["note"] == "got it"

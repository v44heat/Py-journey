from app.api.v1.endpoints import data
from app.api.v1.endpoints.progress import ProgressIn, save_progress
from app.cli import create_owner
from app.models import Programme, User
from app.seed import seed


def test_search_duplicate_backup_restore(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = seed(db, user.id)
    found = data.search(user, db, q="palindrome")
    assert len(found) == 1
    save_progress(
        found[0]["id"], ProgressIn(status="COMPLETED", remarks="ok"), user, db
    )
    assert len(data.search(user, db, q="palindrome", status="COMPLETED")) == 1
    assert data.duplicate(programme.id, user, db)["title"].endswith("(copy)")

    saved = data.Backup.model_validate(data.backup(user, db))
    other = User(username="b", email="b@example.com", password_hash="x")
    db.add(other)
    db.commit()
    assert len(data.restore(saved, other, db)["restored"]) == 2
    assert len(data.restore(saved, other, db)["skipped"]) == 2
    again = data.search(other, db, q="palindrome", status="COMPLETED")
    assert len(again) == 1
    assert db.query(Programme).filter_by(owner_id=user.id).count() == 2

from datetime import UTC, datetime, timedelta

import pytest

from app.api.v1.endpoints import journal as j
from app.cli import create_owner
from app.models import Programme


def test_journal_search_and_sessions(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = Programme(owner_id=user.id, title="P", slug="p", duration_days=1)
    db.add(programme)
    db.commit()

    body = j.EntryIn(
        programme_id=programme.id, title="Loops", content="100% done", tags=["py"]
    )
    entry = j.add_entry(body, user, db)
    assert len(j.entries(user, db, q="100%", tag="py")) == 1
    assert j.entries(user, db, q="1%0") == []
    j.delete_entry(entry["id"], user, db)
    with pytest.raises(LookupError):
        j.delete_entry(entry["id"], user, db)

    end = datetime.now(UTC)
    session = j.SessionIn(
        programme_id=programme.id,
        started_at=end - timedelta(minutes=25),
        ended_at=end,
        duration_minutes=25,
    )
    j.add_session(session, user, db)
    j.add_session(session, user, db)
    assert j.sessions(user, db)["focus_minutes"] == 25

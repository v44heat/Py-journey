from uuid import uuid4

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints import journal
from app.api.v1.endpoints.sync import Operation, sync
from app.cli import create_owner
from app.models import ChallengeDay, Exercise, Programme, Stage


def test_duplicates_and_conflicts(db):
    user = create_owner(db, "owner", "o@example.com", "correct-horse-battery")
    programme = Programme(owner_id=user.id, title="P", slug="p", duration_days=1)
    stage = Stage(programme=programme, title="S", stage_number=1)
    db.add(stage)
    db.flush()
    day = ChallengeDay(stage=stage, programme_id=programme.id, day_number=1, title="D")
    exercise = Exercise(day=day, title="E", exercise_number=1)
    db.add(exercise)
    db.commit()

    entry = {"programme_id": programme.id, "title": "Offline", "content": "x"}
    op = Operation(operation_id=uuid4(), type="journal", payload=entry)
    assert sync(op, user, db)["result"] == "applied"
    assert sync(op, user, db)["result"] == "duplicate"
    assert len(journal.entries(user, db)) == 1

    def progress():
        return Operation(
            operation_id=uuid4(),
            type="progress",
            target_id=exercise.id,
            payload={"status": "COMPLETED"},
        )

    assert sync(progress(), user, db)["result"] == "applied"
    with pytest.raises(HTTPException) as error:
        sync(progress(), user, db)  # based on a state that no longer exists
    assert error.value.status_code == 409

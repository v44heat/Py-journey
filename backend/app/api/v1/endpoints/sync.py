from typing import Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, ValidationError
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import owned
from app.api.v1.endpoints.journal import EntryIn, add_entry
from app.api.v1.endpoints.progress import ProgressIn, save_progress
from app.models import Exercise, ExerciseProgress, SyncOperation

router = APIRouter()


class Operation(BaseModel):
    operation_id: UUID
    type: Literal["progress", "journal"]
    target_id: int | None = None
    base_updated_at: AwareDatetime | None = None
    payload: dict


@router.post("/sync")
def sync(op: Operation, user: CurrentUser, db: Db) -> dict[str, str]:
    try:
        schema = ProgressIn if op.type == "progress" else EntryIn
        body = schema.model_validate(op.payload)
    except ValidationError:
        raise HTTPException(422, "The saved change is not valid") from None

    first_time = db.scalar(
        insert(SyncOperation)
        .values(user_id=user.id, operation_id=str(op.operation_id))
        .on_conflict_do_nothing()
        .returning(SyncOperation.id)
    )
    if not first_time:
        return {"result": "duplicate"}

    # The functions below commit, saving the change and its operation id together.
    if op.type == "journal":
        add_entry(body, user, db)
    else:
        owned(db, user, Exercise, op.target_id)
        current = db.scalar(
            select(ExerciseProgress)
            .filter_by(user_id=user.id, exercise_id=op.target_id)
            .with_for_update()
        )
        # Policy: the server wins unless it is unchanged since the offline edit began.
        if current and current.updated_at != op.base_updated_at:
            db.rollback()
            raise HTTPException(409, "This exercise was changed somewhere else")
        save_progress(op.target_id, body, user, db)
    return {"result": "applied"}

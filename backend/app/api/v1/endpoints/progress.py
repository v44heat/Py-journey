from datetime import UTC, datetime
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import out, owned
from app.models import ChallengeDay, Exercise, ExerciseProgress, Programme, Stage

router = APIRouter()
Status = Literal["NOT_STARTED", "IN_PROGRESS", "COMPLETED", "NEEDS_REVISION"]
Note = Field(None, max_length=10_000)


class ProgressIn(BaseModel):
    status: Status
    time_spent_minutes: int = Field(0, ge=0, le=100_000)
    difficulty_rating: int | None = Field(None, ge=1, le=5)
    remarks: str | None = Note
    challenges_faced: str | None = Note
    solution_approach: str | None = Note
    improvement_notes: str | None = Note
    github_repository_url: str | None = Field(None, max_length=500)
    github_commit_url: str | None = Field(None, max_length=500)
    github_branch: str | None = Field(None, max_length=255)

    @field_validator("github_repository_url", "github_commit_url")
    @classmethod
    def github_only(cls, value: str | None) -> str | None:
        if value and not value.startswith("https://github.com/"):
            raise ValueError("must start with https://github.com/")
        return value or None


def records(db, user, exercise_ids: list[int]) -> dict[int, ExerciseProgress]:
    query = select(ExerciseProgress).where(
        ExerciseProgress.user_id == user.id,
        ExerciseProgress.exercise_id.in_(exercise_ids),
    )
    return {p.exercise_id: p for p in db.scalars(query)}


def tally(statuses: list[str]) -> dict:
    total, done = len(statuses), statuses.count("COMPLETED")
    return {
        "total": total,
        "completed": done,
        "in_progress": statuses.count("IN_PROGRESS"),
        "needs_revision": statuses.count("NEEDS_REVISION"),
        "percent": done * 100 // total if total else 0,  # never rounds up to 100
    }


@router.get("/programmes/{id}/roadmap")
def roadmap(id: int, user: CurrentUser, db: Db) -> dict:
    programme = owned(db, user, Programme, id)
    rows = db.execute(
        select(Stage, ChallengeDay, ExerciseProgress.status, Exercise.id)
        .select_from(Stage)
        .outerjoin(ChallengeDay, ChallengeDay.stage_id == Stage.id)
        .outerjoin(Exercise, Exercise.challenge_day_id == ChallengeDay.id)
        .outerjoin(
            ExerciseProgress,
            (ExerciseProgress.exercise_id == Exercise.id)
            & (ExerciseProgress.user_id == user.id),
        )
        .where(Stage.programme_id == id)
        .order_by(Stage.stage_number, ChallengeDay.day_number)
    ).all()
    stages: dict[int, dict] = {}
    for stage, day, status, exercise_id in rows:
        entry = stages.setdefault(stage.id, {"stage": stage, "days": {}})
        if day:
            statuses = entry["days"].setdefault(day.id, (day, []))[1]
            if exercise_id:
                statuses.append(status or "NOT_STARTED")
    everything = [
        x for s in stages.values() for _, st in s["days"].values() for x in st
    ]
    return tally(everything) | {
        "title": programme.title,
        "stages": [
            tally([x for _, st in s["days"].values() for x in st])
            | {
                "id": s["stage"].id,
                "title": s["stage"].title,
                "days": [
                    tally(st) | {"id": d.id, "day_number": d.day_number}
                    for d, st in s["days"].values()
                ],
            }
            for s in stages.values()
        ],
    }


@router.get("/days/{id}")
def day_detail(id: int, user: CurrentUser, db: Db) -> dict:
    day = owned(db, user, ChallengeDay, id)
    exercises = sorted(day.exercises, key=lambda e: e.exercise_number)
    found = records(db, user, [e.id for e in exercises])
    items = [
        out(e) | {"status": found[e.id].status if e.id in found else "NOT_STARTED"}
        for e in exercises
    ]
    return out(day) | tally([i["status"] for i in items]) | {"exercises": items}


@router.get("/exercises/{id}/progress")
def get_progress(id: int, user: CurrentUser, db: Db) -> dict:
    owned(db, user, Exercise, id)
    record = records(db, user, [id]).get(id)
    return out(record) if record else ProgressIn(status="NOT_STARTED").model_dump()


@router.put("/exercises/{id}/progress")
def save_progress(id: int, body: ProgressIn, user: CurrentUser, db: Db) -> dict:
    owned(db, user, Exercise, id)
    db.execute(
        insert(ExerciseProgress)
        .values(user_id=user.id, exercise_id=id)
        .on_conflict_do_nothing()
    )
    record = records(db, user, [id])[id]
    for key, value in body.model_dump(exclude_unset=True).items():
        setattr(record, key, value)
    # Revision keeps the original completion date; reopening clears it.
    if body.status == "COMPLETED":
        record.completed_at = record.completed_at or datetime.now(UTC)
    elif body.status != "NEEDS_REVISION":
        record.completed_at = None
    db.commit()
    db.refresh(record)
    return out(record)

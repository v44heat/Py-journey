from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import out, owned
from app.api.v1.endpoints.progress import ProgressIn, save_progress
from app.models import (
    Achievement,
    ChallengeDay,
    Exercise,
    ExerciseProgress,
    Programme,
    RevisionEntry,
    UserAchievement,
)
from app.services.achievements import check

router = APIRouter()


@router.post("/achievements/check")
def check_achievements(user: CurrentUser, db: Db, tz: str = "UTC") -> list[str]:
    try:
        zone = ZoneInfo(tz)
    except (KeyError, ValueError):
        raise HTTPException(422, "Unknown time zone") from None
    return check(db, user.id, zone)


@router.get("/achievements")
def achievements(user: CurrentUser, db: Db) -> list[dict]:
    rows = db.execute(
        select(Achievement, UserAchievement.unlocked_at)
        .outerjoin(
            UserAchievement,
            (UserAchievement.achievement_id == Achievement.id)
            & (UserAchievement.user_id == user.id),
        )
        .order_by(Achievement.id)
    )
    return [out(a) | {"unlocked_at": at} for a, at in rows]


@router.get("/revision")
def revision(user: CurrentUser, db: Db) -> dict:
    due = db.execute(
        select(Exercise, ChallengeDay, Programme, ExerciseProgress)
        .select_from(ExerciseProgress)
        .join(Exercise)
        .join(ChallengeDay, Exercise.challenge_day_id == ChallengeDay.id)
        .join(Programme, ChallengeDay.programme_id == Programme.id)
        .where(
            ExerciseProgress.user_id == user.id,
            ExerciseProgress.status == "NEEDS_REVISION",
        )
        .order_by(ExerciseProgress.updated_at)
    )
    history = db.execute(
        select(RevisionEntry, Exercise.title)
        .join(Exercise)
        .where(RevisionEntry.user_id == user.id)
        .order_by(RevisionEntry.id.desc())
    )
    return {
        "due": [
            {
                "id": e.id,
                "day_id": d.id,
                "title": e.title,
                "programme": p.title,
                "difficulty": e.difficulty,
                "remarks": r.remarks,
                "challenges_faced": r.challenges_faced,
            }
            for e, d, p, r in due
        ],
        "history": [out(entry) | {"title": title} for entry, title in history],
    }


class ReviewIn(BaseModel):
    note: str = Field("", max_length=10_000)
    outcome: Literal["NEEDS_REVISION", "IN_PROGRESS", "COMPLETED"]


@router.post("/revision/{id}", status_code=201)
def review(id: int, body: ReviewIn, user: CurrentUser, db: Db) -> dict:
    owned(db, user, Exercise, id)
    db.add(RevisionEntry(user_id=user.id, exercise_id=id, **body.model_dump()))
    # Only the status is set, so earlier notes are left as they were.
    return save_progress(id, ProgressIn(status=body.outcome), user, db)

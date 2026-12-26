from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, Db
from app.models import ChallengeDay, Programme, Stage

router = APIRouter(prefix="/programmes")


def summary(p: Programme) -> dict:
    keys = ("id", "title", "status", "duration_days", "total_exercises")
    return {k: getattr(p, k) for k in keys}


@router.get("")
def list_programmes(user: CurrentUser, db: Db) -> list[dict]:
    query = select(Programme).filter_by(owner_id=user.id).order_by(Programme.id)
    return [summary(p) for p in db.scalars(query)]


@router.get("/{programme_id}")
def get_programme(programme_id: int, user: CurrentUser, db: Db) -> dict:
    query = (
        select(Programme)
        .filter_by(id=programme_id, owner_id=user.id)
        .options(
            selectinload(Programme.stages)
            .selectinload(Stage.days)
            .selectinload(ChallengeDay.exercises)
        )
    )
    programme = db.scalar(query)
    if not programme:
        raise LookupError
    return summary(programme) | {
        "stages": [
            {
                "id": s.id,
                "title": f"{s.stage_number}. {s.title}",
                "days": [
                    {
                        "id": d.id,
                        "day_number": d.day_number,
                        "exercises": [
                            {"id": e.id, "description": e.description}
                            for e in sorted(
                                d.exercises, key=lambda e: e.exercise_number
                            )
                        ],
                    }
                    for d in sorted(s.days, key=lambda d: d.day_number)
                ],
            }
            for s in programme.stages
        ]
    }

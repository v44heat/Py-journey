from pydantic import Field
from sqlalchemy.orm import Session

from app.models import ChallengeDay, Exercise, Programme, Stage
from app.schemas.content import DayIn, ExerciseIn, StageIn
from app.schemas.core import ProgrammeCreate


class DayImport(DayIn):
    exercises: list[ExerciseIn] = Field(default_factory=list)


class StageImport(StageIn):
    days: list[DayImport] = Field(default_factory=list)


class ProgrammeImport(ProgrammeCreate):
    stages: list[StageImport] = Field(default_factory=list)


def import_programme(
    db: Session,
    owner_id: int,
    data: ProgrammeImport,
    status: str = "DRAFT",
    commit: bool = True,
) -> Programme:
    """One transaction: either everything is saved or nothing is."""
    programme = Programme(
        owner_id=owner_id, status=status, **data.model_dump(exclude={"stages"})
    )
    db.add(programme)
    db.flush()
    total = 0
    for s in data.stages:
        stage = Stage(programme_id=programme.id, **s.model_dump(exclude={"days"}))
        db.add(stage)
        db.flush()
        for d in s.days:
            fields = d.model_dump(exclude={"exercises"})
            fields["estimated_minutes"] = d.estimated_minutes or sum(
                e.estimated_minutes for e in d.exercises
            )
            day = ChallengeDay(stage_id=stage.id, programme_id=programme.id, **fields)
            day.exercises = [Exercise(**e.model_dump(mode="json")) for e in d.exercises]
            total += len(d.exercises)
            db.add(day)
    programme.total_exercises = total
    if commit:
        db.commit()
    return programme


def export_programme(programme: Programme) -> dict:
    """Content only: no ids, progress or account data."""

    def pick(item, schema, skip=()) -> dict:
        return {k: getattr(item, k) for k in schema.model_fields if k not in skip}

    return pick(programme, ProgrammeImport, {"stages"}) | {
        "stages": [
            pick(s, StageImport, {"days"})
            | {
                "days": [
                    pick(d, DayImport, {"exercises"})
                    | {
                        "exercises": [
                            pick(e, ExerciseIn)
                            for e in sorted(
                                d.exercises, key=lambda e: e.exercise_number
                            )
                        ]
                    }
                    for d in sorted(s.days, key=lambda d: d.day_number)
                ]
            }
            for s in programme.stages
        ]
    }

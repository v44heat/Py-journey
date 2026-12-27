from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import delete, func, select

from app.api.deps import CurrentUser, Db
from app.models import ChallengeDay, Exercise, Programme, Stage
from app.schemas import content as s
from app.schemas.core import ProgrammeCreate

router = APIRouter()


def owned(db, user, model, id: int):
    query = select(model).where(model.id == id)
    if model is Exercise:
        query = query.join(ChallengeDay)
    if model in (Exercise, ChallengeDay):
        query = query.join(Programme, ChallengeDay.programme_id == Programme.id)
    if model is Stage:
        query = query.join(Programme)
    item = db.scalar(query.where(Programme.owner_id == user.id))
    if not item:
        raise LookupError
    return item


def out(item) -> dict:
    return {c.name: getattr(item, c.name) for c in item.__table__.columns}


def recount(db, programme_id: int) -> None:
    db.flush()
    programme = db.get(Programme, programme_id)
    programme.total_exercises = db.scalar(
        select(func.count(Exercise.id))
        .join(ChallengeDay)
        .where(ChallengeDay.programme_id == programme_id)
    )


def programme_of(db, item) -> int | None:
    if isinstance(item, Exercise):
        return db.get(ChallengeDay, item.challenge_day_id).programme_id
    return getattr(item, "programme_id", None)


def save(db, item, body: BaseModel | None = None) -> dict:
    if body:
        for key, value in body.model_dump(mode="json", exclude_unset=True).items():
            setattr(item, key, value)
    db.add(item)
    db.flush()
    if programme_id := programme_of(db, item):
        recount(db, programme_id)
    db.commit()
    db.refresh(item)
    return out(item)


def remove(db, item) -> None:
    # A SQL delete lets the database cascade, or refuse if there is learning history.
    programme_id = programme_of(db, item)
    db.execute(delete(type(item)).where(type(item).id == item.id))
    if programme_id:
        recount(db, programme_id)
    db.commit()


@router.post("/programmes", status_code=201)
def add_programme(body: ProgrammeCreate, user: CurrentUser, db: Db):
    return save(db, Programme(owner_id=user.id, **body.model_dump()))


@router.post("/programmes/{id}/stages", status_code=201)
def add_stage(id: int, body: s.StageIn, user: CurrentUser, db: Db):
    owned(db, user, Programme, id)
    return save(db, Stage(programme_id=id, **body.model_dump()))


@router.post("/stages/{id}/days", status_code=201)
def add_day(id: int, body: s.DayIn, user: CurrentUser, db: Db):
    stage = owned(db, user, Stage, id)
    return save(
        db,
        ChallengeDay(stage_id=id, programme_id=stage.programme_id, **body.model_dump()),
    )


@router.post("/days/{id}/exercises", status_code=201)
def add_exercise(id: int, body: s.ExerciseIn, user: CurrentUser, db: Db):
    owned(db, user, ChallengeDay, id)
    return save(db, Exercise(challenge_day_id=id, **body.model_dump(mode="json")))


@router.get("/exercises/{id}")
def get_exercise(id: int, user: CurrentUser, db: Db):
    return out(owned(db, user, Exercise, id))


def register(path: str, model, schema) -> None:
    def update(id: int, body: schema, user: CurrentUser, db: Db):
        return save(db, owned(db, user, model, id), body)

    def destroy(id: int, user: CurrentUser, db: Db):
        remove(db, owned(db, user, model, id))

    name = model.__tablename__
    router.add_api_route(path, update, methods=["PATCH"], name=f"update_{name}")
    router.add_api_route(
        path, destroy, methods=["DELETE"], status_code=204, name=f"delete_{name}"
    )


register("/programmes/{id}", Programme, s.ProgrammePatch)
register("/stages/{id}", Stage, s.StagePatch)
register("/days/{id}", ChallengeDay, s.DayPatch)
register("/exercises/{id}", Exercise, s.ExercisePatch)

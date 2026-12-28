from datetime import date, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import func, or_, select

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import out, owned
from app.models import ChallengeDay, DailyJournal, Exercise, Programme, StudySession

router = APIRouter()


class EntryIn(BaseModel):
    programme_id: int
    exercise_id: int | None = None
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(max_length=50_000)
    mood: str | None = Field(None, max_length=30)
    tags: list[str] = Field(default_factory=list, max_length=20)


class SessionIn(BaseModel):
    programme_id: int
    exercise_id: int | None = None
    started_at: AwareDatetime
    ended_at: AwareDatetime
    duration_minutes: int = Field(ge=1, le=600)
    session_type: str = Field("FOCUS", pattern="^(FOCUS|SHORT_BREAK|LONG_BREAK)$")
    notes: str | None = Field(None, max_length=5000)


def link(db, user, programme_id: int, exercise_id: int | None) -> int | None:
    """Check ownership; return the exercise's challenge day."""
    owned(db, user, Programme, programme_id)
    if exercise_id is None:
        return None
    day = db.get(ChallengeDay, owned(db, user, Exercise, exercise_id).challenge_day_id)
    if day.programme_id != programme_id:
        raise LookupError
    return day.id


def mine(db, user, model, id: int):
    item = db.scalar(select(model).filter_by(id=id, user_id=user.id))
    if not item:
        raise LookupError
    return item


def write(db, user, entry: DailyJournal, body: EntryIn) -> dict:
    entry.challenge_day_id = link(db, user, body.programme_id, body.exercise_id)
    for key, value in body.model_dump().items():
        setattr(entry, key, value)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return out(entry)


@router.get("/journal")
def entries(
    user: CurrentUser,
    db: Db,
    q: str = "",
    tag: str = "",
    programme_id: int | None = None,
    start: date | None = None,
    end: date | None = None,
):
    J = DailyJournal
    query = select(J).where(J.user_id == user.id).order_by(J.created_at.desc())
    if q:
        query = query.where(
            or_(
                J.title.icontains(q, autoescape=True),
                J.content.icontains(q, autoescape=True),
            )
        )
    if tag:
        query = query.where(J.tags.contains([tag]))
    if programme_id:
        query = query.where(J.programme_id == programme_id)
    if start:  # date filters use UTC days
        query = query.where(J.created_at >= f"{start}T00:00:00+00:00")
    if end:
        query = query.where(J.created_at < f"{end + timedelta(days=1)}T00:00:00+00:00")
    return [out(e) for e in db.scalars(query.limit(200))]


@router.post("/journal", status_code=201)
def add_entry(body: EntryIn, user: CurrentUser, db: Db):
    return write(db, user, DailyJournal(user_id=user.id), body)


@router.put("/journal/{id}")
def edit_entry(id: int, body: EntryIn, user: CurrentUser, db: Db):
    return write(db, user, mine(db, user, DailyJournal, id), body)


@router.delete("/journal/{id}", status_code=204)
def delete_entry(id: int, user: CurrentUser, db: Db):
    db.delete(mine(db, user, DailyJournal, id))
    db.commit()


@router.get("/study-sessions")
def sessions(user: CurrentUser, db: Db) -> dict:
    S = StudySession
    focus = (S.user_id == user.id) & (S.session_type == "FOCUS")
    total = db.scalar(
        select(func.coalesce(func.sum(S.duration_minutes), 0)).where(focus)
    )
    query = select(S).where(S.user_id == user.id).order_by(S.started_at.desc())
    return {
        "focus_minutes": total,
        "items": [out(s) for s in db.scalars(query.limit(50))],
    }


@router.post("/study-sessions", status_code=201)
def add_session(body: SessionIn, user: CurrentUser, db: Db):
    link(db, user, body.programme_id, body.exercise_id)
    span: timedelta = body.ended_at - body.started_at
    if body.duration_minutes * 60 > span.total_seconds() + 60:
        raise HTTPException(422, "Duration is longer than the session")
    query = select(StudySession).filter_by(user_id=user.id, started_at=body.started_at)
    if existing := db.scalar(query):  # a retried save must not count twice
        return out(existing)
    session = StudySession(user_id=user.id, **body.model_dump())
    db.add(session)
    db.commit()
    db.refresh(session)
    return out(session)

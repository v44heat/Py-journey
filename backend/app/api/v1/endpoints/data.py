from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import or_, select

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import owned
from app.api.v1.endpoints.progress import ProgressIn
from app.models import (
    ChallengeDay,
    DailyJournal,
    Exercise,
    ExerciseProgress,
    Programme,
    RevisionEntry,
    StudySession,
    UserSettings,
)
from app.services.content_io import (
    ProgrammeImport,
    export_programme,
    import_programme,
)

router = APIRouter()
Ref = tuple[int, int] | None  # (day number, exercise number)


@router.get("/search")
def search(
    user: CurrentUser,
    db: Db,
    q: str = "",
    programme_id: int | None = None,
    difficulty: str = "",
    status: str = "",
    start: date | None = None,
    end: date | None = None,
) -> list[dict]:
    """Exercise search. Date filters apply to the completion date (UTC)."""
    E, R = Exercise, ExerciseProgress
    query = (
        select(E, ChallengeDay, Programme.title, R.status)
        .join(ChallengeDay, E.challenge_day_id == ChallengeDay.id)
        .join(Programme, ChallengeDay.programme_id == Programme.id)
        .outerjoin(R, (R.exercise_id == E.id) & (R.user_id == user.id))
        .where(Programme.owner_id == user.id)
        .order_by(Programme.id, ChallengeDay.day_number, E.exercise_number)
    )
    if q:
        fields = (E.title, E.description, R.remarks, R.solution_approach)
        query = query.where(or_(*[f.icontains(q, autoescape=True) for f in fields]))
    if programme_id:
        query = query.where(Programme.id == programme_id)
    if difficulty:
        query = query.where(E.difficulty == difficulty)
    if status == "NOT_STARTED":
        query = query.where(or_(R.status.is_(None), R.status == status))
    elif status:
        query = query.where(R.status == status)
    if start:
        query = query.where(R.completed_at >= f"{start}T00:00:00+00:00")
    if end:
        query = query.where(R.completed_at < f"{end + timedelta(1)}T00:00:00+00:00")
    return [
        {
            "id": e.id,
            "day_id": d.id,
            "day_number": d.day_number,
            "title": e.title,
            "programme": programme,
            "status": s or "NOT_STARTED",
        }
        for e, d, programme, s in db.execute(query.limit(100))
    ]


@router.post("/programmes/{id}/duplicate", status_code=201)
def duplicate(id: int, user: CurrentUser, db: Db) -> dict:
    source = owned(db, user, Programme, id)
    data = export_programme(source)
    stamp = datetime.now(UTC).strftime("%Y%m%d%H%M%S%f")
    data["title"] = f"{source.title[:190]} (copy)"
    data["slug"] = f"{source.slug[:170]}-copy-{stamp}"
    copy = import_programme(db, user.id, ProgrammeImport.model_validate(data))
    return {"id": copy.id, "title": copy.title}


class ProgressBackup(ProgressIn):
    ref: tuple[int, int]
    completed_at: AwareDatetime | None = None


class JournalBackup(BaseModel):
    ref: Ref = None
    title: str = Field(max_length=200)
    content: str
    mood: str | None = None
    tags: list[str] = []
    created_at: AwareDatetime


class SessionBackup(BaseModel):
    ref: Ref = None
    started_at: AwareDatetime
    ended_at: AwareDatetime | None = None
    duration_minutes: int = Field(ge=0)
    session_type: str = Field(max_length=30)
    notes: str | None = None


class RevisionBackup(BaseModel):
    ref: tuple[int, int]
    note: str
    outcome: str = Field(max_length=20)
    created_at: AwareDatetime


class ProgrammeBackup(BaseModel):
    content: ProgrammeImport
    status: str = Field(pattern="^(DRAFT|ACTIVE|ARCHIVED)$")
    progress: list[ProgressBackup] = []
    journal: list[JournalBackup] = []
    sessions: list[SessionBackup] = []
    revisions: list[RevisionBackup] = []


class Backup(BaseModel):
    version: int = Field(ge=1, le=1)
    programmes: list[ProgrammeBackup]


def exercise_map(db, programme_id: int) -> dict[int, tuple[int, int]]:
    query = (
        select(Exercise.id, ChallengeDay.day_number, Exercise.exercise_number)
        .join(ChallengeDay)
        .where(ChallengeDay.programme_id == programme_id)
    )
    return {i: (day, number) for i, day, number in db.execute(query)}


@router.get("/backup")
def backup(user: CurrentUser, db: Db) -> dict:
    result = []
    for p in db.scalars(select(Programme).filter_by(owner_id=user.id)):
        refs = exercise_map(db, p.id)

        def rows(model, schema, *where, refs=refs):
            query = select(model).where(model.user_id == user.id, *where)
            return [
                {
                    k: refs.get(getattr(r, "exercise_id", None))
                    if k == "ref"
                    else getattr(r, k)
                    for k in schema.model_fields
                }
                for r in db.scalars(query.order_by(model.id))
            ]

        ids = list(refs)
        result.append(
            {
                "content": export_programme(p),
                "status": p.status,
                "progress": rows(
                    ExerciseProgress,
                    ProgressBackup,
                    ExerciseProgress.exercise_id.in_(ids),
                ),
                "journal": rows(
                    DailyJournal, JournalBackup, DailyJournal.programme_id == p.id
                ),
                "sessions": rows(
                    StudySession, SessionBackup, StudySession.programme_id == p.id
                ),
                "revisions": rows(
                    RevisionEntry,
                    RevisionBackup,
                    RevisionEntry.exercise_id.in_(ids),
                ),
            }
        )
    return {"version": 1, "programmes": result}


@router.post("/restore")
def restore(body: Backup, user: CurrentUser, db: Db) -> dict[str, list[str]]:
    """Adds missing programmes with their history. Never changes existing ones."""
    restored, skipped = [], []
    for item in body.programmes:
        slug = item.content.slug
        if db.scalar(select(Programme.id).filter_by(owner_id=user.id, slug=slug)):
            skipped.append(item.content.title)
            continue
        programme = import_programme(
            db, user.id, item.content, item.status, commit=False
        )
        db.flush()
        ids = {ref: i for i, ref in exercise_map(db, programme.id).items()}
        for r in item.progress:
            db.add(
                ExerciseProgress(
                    user_id=user.id,
                    exercise_id=ids[r.ref],
                    **r.model_dump(exclude={"ref"}),
                )
            )
        for j in item.journal:
            exercise_id = ids.get(j.ref)
            day = (
                db.get(Exercise, exercise_id).challenge_day_id if exercise_id else None
            )
            db.add(
                DailyJournal(
                    user_id=user.id,
                    programme_id=programme.id,
                    exercise_id=exercise_id,
                    challenge_day_id=day,
                    **j.model_dump(exclude={"ref"}),
                )
            )
        for s in item.sessions:
            db.add(
                StudySession(
                    user_id=user.id,
                    programme_id=programme.id,
                    exercise_id=ids.get(s.ref),
                    **s.model_dump(exclude={"ref"}),
                )
            )
        for v in item.revisions:
            db.add(
                RevisionEntry(
                    user_id=user.id,
                    exercise_id=ids[v.ref],
                    **v.model_dump(exclude={"ref"}),
                )
            )
        restored.append(programme.title)
    db.commit()
    return {"restored": restored, "skipped": skipped}


class Preferences(BaseModel):
    notifications_enabled: bool = False


@router.get("/settings")
def preferences(user: CurrentUser, db: Db) -> Preferences:
    row = db.scalar(select(UserSettings).filter_by(user_id=user.id))
    return Preferences(notifications_enabled=bool(row and row.notifications_enabled))


@router.put("/settings")
def save_preferences(body: Preferences, user: CurrentUser, db: Db) -> Preferences:
    row = db.scalar(select(UserSettings).filter_by(user_id=user.id))
    row = row or UserSettings(user_id=user.id)
    row.notifications_enabled = body.notifications_enabled
    db.add(row)
    db.commit()
    return body

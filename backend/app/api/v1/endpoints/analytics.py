from collections import Counter
from datetime import datetime
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.api.deps import CurrentUser, Db
from app.api.v1.endpoints.content import owned
from app.api.v1.endpoints.progress import roadmap, tally
from app.models import (
    ChallengeDay,
    Exercise,
    ExerciseProgress,
    Programme,
    StudySession,
)
from app.services.streaks import streaks

router = APIRouter()


@router.get("/programmes/{id}/analytics")
def analytics(id: int, user: CurrentUser, db: Db, tz: str = "UTC") -> dict:
    owned(db, user, Programme, id)
    try:
        zone = ZoneInfo(tz)
    except (KeyError, ValueError):
        raise HTTPException(422, "Unknown time zone") from None

    def local(moment):
        return moment.astimezone(zone).date()

    # Activity, streaks and hours cover every programme.
    done = db.execute(
        select(ExerciseProgress.completed_at, Exercise.title)
        .join(Exercise)
        .where(
            ExerciseProgress.user_id == user.id,
            ExerciseProgress.completed_at.is_not(None),
        )
    ).all()
    focus = db.execute(
        select(StudySession.started_at, StudySession.duration_minutes).where(
            StudySession.user_id == user.id, StudySession.session_type == "FOCUS"
        )
    ).all()
    completions = Counter(local(at) for at, _ in done)
    minutes: Counter = Counter()
    for at, length in focus:
        minutes[local(at)] += length
    active = set(completions) | {d for d, m in minutes.items() if m > 0}
    today = datetime.now(zone).date()
    current, longest = streaks(active, today)

    rows = db.execute(
        select(Exercise, ChallengeDay, ExerciseProgress.status)
        .join(ChallengeDay, Exercise.challenge_day_id == ChallengeDay.id)
        .outerjoin(
            ExerciseProgress,
            (ExerciseProgress.exercise_id == Exercise.id)
            & (ExerciseProgress.user_id == user.id),
        )
        .where(ChallengeDay.programme_id == id)
        .order_by(ChallengeDay.day_number, Exercise.exercise_number)
    ).all()
    levels: dict[str, list[str]] = {}
    for exercise, _, status in rows:
        key = exercise.difficulty or "Unrated"
        levels.setdefault(key, []).append(status or "NOT_STARTED")
    pending = [r for r in rows if r[2] in (None, "NOT_STARTED", "IN_PROGRESS")]
    pending.sort(key=lambda r: r[2] != "IN_PROGRESS")  # started work first

    recent = [(at, f"Completed: {title}") for at, title in done]
    recent += [(at, f"Focused for {length} minutes") for at, length in focus]

    return {
        "today": today.isoformat(),
        "current_streak": current,
        "longest_streak": longest,
        "focus_minutes": sum(minutes.values()),
        "activity": [
            {"date": d.isoformat(), "completed": completions[d], "minutes": minutes[d]}
            for d in sorted(active)
        ],
        "progress": roadmap(id, user, db),
        "difficulty": [{"name": k} | tally(v) for k, v in levels.items()],
        "upcoming": [
            {
                "id": e.id,
                "day_id": d.id,
                "day_number": d.day_number,
                "title": e.title,
                "status": s or "NOT_STARTED",
            }
            for e, d, s in pending[:5]
        ],
        "recent": [
            {"at": at.isoformat(), "text": text}
            for at, text in sorted(recent, reverse=True)[:8]
        ],
    }

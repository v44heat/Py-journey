from datetime import UTC, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.models import (
    Achievement,
    ChallengeDay,
    Exercise,
    ExerciseProgress,
    Programme,
    StudySession,
    UserAchievement,
)
from app.services.streaks import streaks

# name, description, category, requirement_type, requirement_value
DEFINITIONS = [
    ("First Exercise", "Complete an exercise", "", "exercises", 1),
    ("First Completed Day", "Finish every exercise in a day", "", "days", 1),
    ("7-Day Streak", "Learn 7 days in a row", "", "streak", 7),
    ("30-Day Streak", "Learn 30 days in a row", "", "streak", 30),
    *[
        (f"{n} Days Completed", f"Complete {n} challenge days", "", "days", n)
        for n in (25, 50, 75, 100)
    ],
    ("First Advanced Challenge", "Complete an advanced exercise", "", "advanced", 1),
    ("Python Graduate", "Finish a whole Python programme", "Python", "programme", 1),
]


def measure(db, user_id: int, zone: ZoneInfo) -> dict:
    rows = db.execute(
        select(Programme, ChallengeDay.id, Exercise.difficulty, ExerciseProgress)
        .select_from(Exercise)
        .join(ChallengeDay, Exercise.challenge_day_id == ChallengeDay.id)
        .join(Programme, ChallengeDay.programme_id == Programme.id)
        .outerjoin(
            ExerciseProgress,
            (ExerciseProgress.exercise_id == Exercise.id)
            & (ExerciseProgress.user_id == user_id),
        )
        .where(Programme.owner_id == user_id)
    ).all()
    days: dict[int, bool] = {}
    programmes: dict[int, tuple[str, bool]] = {}
    exercises = advanced = 0
    active = set()
    for programme, day_id, difficulty, record in rows:
        done = bool(record and record.status == "COMPLETED")
        days[day_id] = days.get(day_id, True) and done
        _, so_far = programmes.get(programme.id, ("", True))
        programmes[programme.id] = (programme.category, so_far and done)
        exercises += done
        advanced += done and difficulty.startswith("Advanced")
        if record and record.completed_at:
            active.add(record.completed_at.astimezone(zone).date())
    sessions = db.scalars(
        select(StudySession.started_at).where(
            StudySession.user_id == user_id,
            StudySession.session_type == "FOCUS",
            StudySession.duration_minutes > 0,
        )
    )
    active |= {s.astimezone(zone).date() for s in sessions}
    return {
        "exercises": exercises,
        "days": sum(days.values()),
        "advanced": advanced,
        "streak": streaks(active, datetime.now(zone).date())[1],
        "programme": {category for category, done in programmes.values() if done},
    }


def check(db, user_id: int, zone: ZoneInfo) -> list[str]:
    """Unlock what is earned and return the names that are new. Awards are kept."""
    for name, description, category, kind, value in DEFINITIONS:
        db.execute(
            insert(Achievement)
            .values(
                name=name,
                description=description,
                category=category,
                icon="trophy",
                requirement_type=kind,
                requirement_value=value,
            )
            .on_conflict_do_nothing()
        )
    have = measure(db, user_id, zone)
    new = []
    for a in db.scalars(select(Achievement).order_by(Achievement.id)):
        if a.requirement_type == "programme":
            earned = a.category in have["programme"]
        else:
            earned = have[a.requirement_type] >= a.requirement_value
        if not earned:
            continue
        added = db.scalar(
            insert(UserAchievement)
            .values(user_id=user_id, achievement_id=a.id, unlocked_at=datetime.now(UTC))
            .on_conflict_do_nothing()
            .returning(UserAchievement.id)
        )
        if added:
            new.append(a.name)
    db.commit()
    return new

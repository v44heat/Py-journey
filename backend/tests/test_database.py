import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError

from app.db.session import engine
from app.main import app
from app.models import ChallengeDay, Exercise, ExerciseProgress, Programme, Stage, User
from app.services.programmes import ProgrammeService


def make(db):
    user = User(username="owner", email="o@example.com", password_hash="x")
    db.add(user)
    db.flush()
    programme = Programme(owner_id=user.id, title="P", slug="p", duration_days=1)
    stage = Stage(programme=programme, title="S", stage_number=1)
    db.add(stage)
    db.flush()
    day = ChallengeDay(stage=stage, programme_id=programme.id, day_number=1, title="D")
    exercise = Exercise(day=day, title="E", exercise_number=1)
    db.add(exercise)
    db.flush()
    db.add(ExerciseProgress(user_id=user.id, exercise_id=exercise.id))
    db.commit()
    return user, programme, stage, exercise


def test_all_tables_exist():
    expected = [
        "users",
        "programmes",
        "stages",
        "challenge_days",
        "exercises",
        "exercise_progress",
        "daily_journal",
        "study_sessions",
        "achievements",
        "user_achievements",
        "user_settings",
        "github_connections",
    ]
    assert set(expected) <= set(inspect(engine).get_table_names())


def test_relationships(db):
    _, programme, stage, exercise = make(db)
    assert programme.stages == [stage]
    assert stage.days[0].exercises == [exercise]


def test_duplicate_progress_rejected(db):
    user, _, _, exercise = make(db)
    db.add(ExerciseProgress(user_id=user.id, exercise_id=exercise.id))
    with pytest.raises(IntegrityError):
        db.flush()


def test_duplicate_day_number_rejected(db):
    _, programme, stage, _ = make(db)
    db.add(
        ChallengeDay(
            stage_id=stage.id, programme_id=programme.id, day_number=1, title="x"
        )
    )
    with pytest.raises(IntegrityError):
        db.flush()


def test_bad_status_rejected(db):
    _, programme, _, _ = make(db)
    programme.status = "NOPE"
    with pytest.raises(IntegrityError):
        db.flush()


def test_history_blocks_exercise_delete(db):
    *_, exercise = make(db)
    db.delete(exercise)
    with pytest.raises(IntegrityError):
        db.flush()


def test_archive_keeps_progress(db):
    user, programme, _, _ = make(db)
    assert ProgrammeService(db).archive(programme.id, user.id).status == "ARCHIVED"
    assert db.query(ExerciseProgress).count() == 1


def test_database_health():
    assert TestClient(app).get("/api/v1/health/db").status_code == 200

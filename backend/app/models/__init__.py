from datetime import datetime

from sqlalchemy import CheckConstraint as Check
from sqlalchemy import DateTime, ForeignKey, ForeignKeyConstraint, String, Text
from sqlalchemy import UniqueConstraint as Unique
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, relationship
from sqlalchemy.orm import mapped_column as col

from app.db.base import Base


def fk(target: str, ondelete: str = "CASCADE", **kw):
    return col(ForeignKey(target, ondelete=ondelete), index=True, **kw)


class User(Base):
    __tablename__ = "users"
    username: Mapped[str] = col(String(50), unique=True)
    email: Mapped[str] = col(String(254), unique=True)
    password_hash: Mapped[str] = col(String(255))
    is_active: Mapped[bool] = col(default=True, server_default="true")
    token_version: Mapped[int] = col(default=0, server_default="0")


class Programme(Base):
    __tablename__ = "programmes"
    __table_args__ = (
        Unique("owner_id", "slug"),
        Check("status IN ('DRAFT','ACTIVE','ARCHIVED')", name="status"),
        Check("duration_days > 0 AND total_exercises >= 0", name="counts"),
    )
    owner_id: Mapped[int] = fk("users.id")
    title: Mapped[str] = col(String(200))
    slug: Mapped[str] = col(String(200))
    description: Mapped[str] = col(Text, default="")
    category: Mapped[str] = col(String(100), default="")
    difficulty: Mapped[str] = col(String(30), default="")
    duration_days: Mapped[int]
    total_exercises: Mapped[int] = col(default=0)
    cover_image: Mapped[str | None] = col(String(500))
    status: Mapped[str] = col(String(20), default="DRAFT", index=True)
    stages: Mapped[list["Stage"]] = relationship(
        back_populates="programme", order_by="Stage.stage_number", passive_deletes=True
    )


class Stage(Base):
    __tablename__ = "stages"
    __table_args__ = (
        Unique("programme_id", "stage_number"),
        Unique("id", "programme_id"),
    )
    programme_id: Mapped[int] = fk("programmes.id")
    title: Mapped[str] = col(String(200))
    description: Mapped[str] = col(Text, default="")
    stage_number: Mapped[int]
    difficulty: Mapped[str] = col(String(30), default="")
    learning_objectives: Mapped[list] = col(JSONB, default=list)
    programme: Mapped[Programme] = relationship(back_populates="stages")
    days: Mapped[list["ChallengeDay"]] = relationship(
        back_populates="stage", passive_deletes=True
    )


class ChallengeDay(Base):
    __tablename__ = "challenge_days"
    __table_args__ = (
        Unique("programme_id", "day_number"),
        # A day's stage must belong to the same programme as the day.
        ForeignKeyConstraint(
            ["stage_id", "programme_id"],
            ["stages.id", "stages.programme_id"],
            ondelete="CASCADE",
        ),
        Check("day_number > 0", name="day_number"),
    )
    stage_id: Mapped[int] = col(index=True)
    programme_id: Mapped[int] = fk("programmes.id")
    day_number: Mapped[int]
    title: Mapped[str] = col(String(200))
    description: Mapped[str] = col(Text, default="")
    estimated_minutes: Mapped[int] = col(default=0)
    learning_objectives: Mapped[list] = col(JSONB, default=list)
    prerequisite_day: Mapped[int | None] = fk("challenge_days.id", "SET NULL")
    stage: Mapped[Stage] = relationship(back_populates="days")
    exercises: Mapped[list["Exercise"]] = relationship(
        back_populates="day", passive_deletes=True
    )


class Exercise(Base):
    __tablename__ = "exercises"
    __table_args__ = (Unique("challenge_day_id", "exercise_number"),)
    challenge_day_id: Mapped[int] = fk("challenge_days.id")
    title: Mapped[str] = col(String(200))
    description: Mapped[str] = col(Text, default="")
    instructions: Mapped[str] = col(Text, default="")
    exercise_number: Mapped[int]
    difficulty: Mapped[str] = col(String(30), default="", index=True)
    concepts: Mapped[list] = col(JSONB, default=list)
    estimated_minutes: Mapped[int] = col(default=0)
    starter_code: Mapped[str | None] = col(Text)
    example_input: Mapped[str | None] = col(Text)
    example_output: Mapped[str | None] = col(Text)
    acceptance_criteria: Mapped[list] = col(JSONB, default=list)
    resources: Mapped[list | None] = col(JSONB)
    day: Mapped[ChallengeDay] = relationship(back_populates="exercises")


class ExerciseProgress(Base):
    __tablename__ = "exercise_progress"
    __table_args__ = (
        Unique("user_id", "exercise_id"),
        Check(
            "status IN ('NOT_STARTED','IN_PROGRESS','COMPLETED','NEEDS_REVISION')",
            name="status",
        ),
        Check("time_spent_minutes >= 0", name="time_spent"),
    )
    user_id: Mapped[int] = fk("users.id")
    # RESTRICT: an exercise with history cannot be deleted by accident.
    exercise_id: Mapped[int] = fk("exercises.id", "RESTRICT")
    status: Mapped[str] = col(String(20), default="NOT_STARTED", index=True)
    completed_at: Mapped[datetime | None] = col(DateTime(timezone=True), index=True)
    difficulty_rating: Mapped[int | None]
    time_spent_minutes: Mapped[int] = col(default=0)
    solution_approach: Mapped[str | None] = col(Text)
    remarks: Mapped[str | None] = col(Text)
    challenges_faced: Mapped[str | None] = col(Text)
    improvement_notes: Mapped[str | None] = col(Text)
    github_repository_url: Mapped[str | None] = col(String(500))
    github_commit_url: Mapped[str | None] = col(String(500))
    github_branch: Mapped[str | None] = col(String(255))


class DailyJournal(Base):
    __tablename__ = "daily_journal"
    user_id: Mapped[int] = fk("users.id")
    programme_id: Mapped[int] = fk("programmes.id", "RESTRICT")
    challenge_day_id: Mapped[int | None] = fk("challenge_days.id", "SET NULL")
    exercise_id: Mapped[int | None] = fk("exercises.id", "SET NULL")
    title: Mapped[str] = col(String(200))
    content: Mapped[str] = col(Text)
    mood: Mapped[str | None] = col(String(30))
    tags: Mapped[list] = col(JSONB, default=list)


class StudySession(Base):
    __tablename__ = "study_sessions"
    __table_args__ = (
        Check("duration_minutes >= 0", name="duration"),
        Check("ended_at IS NULL OR ended_at >= started_at", name="time_order"),
    )
    user_id: Mapped[int] = fk("users.id")
    programme_id: Mapped[int] = fk("programmes.id", "RESTRICT")
    exercise_id: Mapped[int | None] = fk("exercises.id", "SET NULL")
    started_at: Mapped[datetime] = col(DateTime(timezone=True), index=True)
    ended_at: Mapped[datetime | None] = col(DateTime(timezone=True))
    duration_minutes: Mapped[int] = col(default=0)
    session_type: Mapped[str] = col(String(30))
    notes: Mapped[str | None] = col(Text)


class Achievement(Base):
    __tablename__ = "achievements"
    name: Mapped[str] = col(String(100), unique=True)
    description: Mapped[str] = col(Text)
    category: Mapped[str] = col(String(50))
    icon: Mapped[str] = col(String(50))
    requirement_type: Mapped[str] = col(String(50))
    requirement_value: Mapped[int]


class UserAchievement(Base):
    __tablename__ = "user_achievements"
    __table_args__ = (Unique("user_id", "achievement_id"),)
    user_id: Mapped[int] = fk("users.id")
    achievement_id: Mapped[int] = fk("achievements.id")
    unlocked_at: Mapped[datetime] = col(DateTime(timezone=True))


class UserSettings(Base):
    __tablename__ = "user_settings"
    user_id: Mapped[int] = col(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    theme: Mapped[str] = col(String(10), default="dark")
    timezone: Mapped[str] = col(String(64), default="UTC")
    daily_learning_goal_minutes: Mapped[int] = col(default=60)
    preferred_study_duration: Mapped[int] = col(default=25)
    notifications_enabled: Mapped[bool] = col(default=False)


class GitHubConnection(Base):
    __tablename__ = "github_connections"
    user_id: Mapped[int] = col(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    github_username: Mapped[str] = col(String(39))
    encrypted_access_token: Mapped[str | None] = col(Text)
    connection_status: Mapped[str] = col(String(20))


class RevisionEntry(Base):
    """Append-only history of revision notes."""

    __tablename__ = "revision_entries"
    user_id: Mapped[int] = fk("users.id")
    exercise_id: Mapped[int] = fk("exercises.id", "RESTRICT")
    note: Mapped[str] = col(Text)
    outcome: Mapped[str] = col(String(20))


class SyncOperation(Base):
    """Offline operations already applied, so a resend changes nothing."""

    __tablename__ = "sync_operations"
    __table_args__ = (Unique("user_id", "operation_id"),)
    user_id: Mapped[int] = fk("users.id")
    operation_id: Mapped[str] = col(String(36))

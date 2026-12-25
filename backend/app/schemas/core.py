"""Core schemas. Request schemas for other features arrive with their endpoints."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    updated_at: datetime


class UserRead(Read):
    username: str
    email: str
    is_active: bool


class ProgrammeCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    slug: str = Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=200)
    description: str = ""
    category: str = Field("", max_length=100)
    difficulty: str = Field("", max_length=30)
    duration_days: int = Field(gt=0)


class ProgrammeRead(Read, ProgrammeCreate):
    total_exercises: int
    status: Literal["DRAFT", "ACTIVE", "ARCHIVED"]


class GitHubConnectionRead(Read):
    """Deliberately has no token field."""

    github_username: str
    connection_status: str

from typing import Literal

from pydantic import BaseModel, Field, HttpUrl, create_model, model_validator

from app.schemas.core import ProgrammeCreate

Title = Field(min_length=1, max_length=200)
Level = Field("", max_length=30)


class StageIn(BaseModel):
    title: str = Title
    stage_number: int = Field(gt=0)
    description: str = ""
    difficulty: str = Level
    learning_objectives: list[str] = []


class DayIn(BaseModel):
    title: str = Title
    day_number: int = Field(gt=0)
    description: str = ""
    estimated_minutes: int = Field(0, ge=0)
    learning_objectives: list[str] = []


class ExerciseIn(BaseModel):
    title: str = Title
    exercise_number: int = Field(gt=0)
    description: str = ""
    instructions: str = ""
    difficulty: str = Level
    concepts: list[str] = []
    estimated_minutes: int = Field(0, ge=0)
    starter_code: str | None = None
    example_input: str | None = None
    example_output: str | None = None
    acceptance_criteria: list[str] = []
    resources: list[HttpUrl] | None = None


def patch_of(schema: type[BaseModel], **extra) -> type[BaseModel]:
    """All fields optional; explicit nulls are refused unless the field allows them."""
    nullable = {"starter_code", "example_input", "example_output", "resources"}

    class Patch(BaseModel):
        @model_validator(mode="before")
        @classmethod
        def no_nulls(cls, data):
            if isinstance(data, dict) and any(
                v is None and k not in nullable for k, v in data.items()
            ):
                raise ValueError("null is not allowed")
            return data

    fields = {
        name: (f.rebuild_annotation() | None, None)
        for name, f in schema.model_fields.items()
    }
    return create_model(f"{schema.__name__}Patch", __base__=Patch, **fields, **extra)


ProgrammePatch = patch_of(
    ProgrammeCreate,
    status=(Literal["DRAFT", "ACTIVE", "ARCHIVED"] | None, None),
)
StagePatch = patch_of(StageIn)
DayPatch = patch_of(DayIn)
ExercisePatch = patch_of(ExerciseIn)

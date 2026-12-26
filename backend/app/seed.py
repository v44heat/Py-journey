"""Load programme content: python -m app.seed. Adds what is missing, never overwrites edits."""

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models import ChallengeDay, Exercise, Programme, Stage, User

CONTENT = Path(__file__).parents[2] / "content/python-100-days/programme.json"


def seed(db: Session, owner_id: int) -> Programme:
    data = json.loads(CONTENT.read_text(encoding="utf-8"))
    programme = db.scalar(
        select(Programme).filter_by(owner_id=owner_id, slug=data["slug"])
    )
    if programme:
        return programme  # seeding is one transaction, so an existing programme is complete
    fields = ("slug", "title", "category", "difficulty", "duration_days")
    programme = Programme(
        owner_id=owner_id, status="ACTIVE", **{k: data[k] for k in fields}
    )
    db.add(programme)
    db.flush()
    for s in data["stages"]:
        keys = ("stage_number", "title", "difficulty", "learning_objectives")
        stage = Stage(programme=programme, **{k: s[k] for k in keys})
        db.add(stage)
        db.flush()
        for d in s["days"]:
            day = ChallengeDay(
                stage=stage,
                programme_id=programme.id,
                day_number=d["day_number"],
                title=d["title"],
                estimated_minutes=sum(e["estimated_minutes"] for e in d["exercises"]),
            )
            day.exercises = [
                Exercise(**{k: v for k, v in e.items() if k != "learning_objectives"})
                for e in d["exercises"]
            ]
            db.add(day)
            programme.total_exercises = (programme.total_exercises or 0) + len(
                day.exercises
            )
    db.commit()
    return programme


if __name__ == "__main__":
    with SessionLocal() as session:
        owner = session.scalar(select(User))
        if not owner:
            raise SystemExit("Create the owner first: python -m app.cli")
        print(f"{seed(session, owner.id).title}: ready")

"""Load programme content: python -m app.seed. Adds what is missing, never overwrites edits."""

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models import Programme, User
from app.services.content_io import ProgrammeImport, import_programme

CONTENT = Path(__file__).parents[2] / "content/python-100-days/programme.json"


def seed(db: Session, owner_id: int) -> Programme:
    data = json.loads(CONTENT.read_text(encoding="utf-8"))
    programme = db.scalar(
        select(Programme).filter_by(owner_id=owner_id, slug=data["slug"])
    )
    if programme:
        return programme  # seeding is one transaction, so an existing programme is complete
    return import_programme(
        db, owner_id, ProgrammeImport.model_validate(data), "ACTIVE"
    )


if __name__ == "__main__":
    with SessionLocal() as session:
        owner = session.scalar(select(User))
        if not owner:
            raise SystemExit("Create the owner first: python -m app.cli")
        print(f"{seed(session, owner.id).title}: ready")

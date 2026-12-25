from sqlalchemy.orm import Session

from app.models import Programme
from app.repositories.base import Repository


class ProgrammeService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.programmes = Repository(db, Programme)

    def archive(self, programme_id: int, owner_id: int) -> Programme:
        """Change status only, so historical progress is kept."""
        programme = self.programmes.get(programme_id)
        if programme is None or programme.owner_id != owner_id:
            raise LookupError("Programme not found")
        programme.status = "ARCHIVED"
        self.db.commit()
        return programme

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import Base


class Repository[T: Base]:
    def __init__(self, db: Session, model: type[T]) -> None:
        self.db, self.model = db, model

    def get(self, id: int) -> T | None:
        return self.db.get(self.model, id)

    def add(self, item: T) -> T:
        self.db.add(item)
        self.db.flush()
        return item

    def list(self, limit: int = 100, offset: int = 0) -> list[T]:
        query = select(self.model).order_by(self.model.id).limit(limit).offset(offset)
        return list(self.db.scalars(query))

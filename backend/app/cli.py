"""Create the single owner account: python -m app.cli"""

from getpass import getpass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hasher
from app.db.session import SessionLocal
from app.models import User


def create_owner(db: Session, username: str, email: str, password: str) -> User:
    if db.scalar(select(User.id).limit(1)):
        raise ValueError("An owner account already exists")
    if not username or "@" not in email or not 12 <= len(password) <= 128:
        raise ValueError("Need a username, an email and a 12-128 character password")
    user = User(username=username, email=email, password_hash=hasher.hash(password))
    db.add(user)
    db.commit()
    return user


if __name__ == "__main__":
    with SessionLocal() as session:
        try:
            create_owner(
                session,
                input("Username: ").strip(),
                input("Email: ").strip(),
                getpass("Password: "),
            )
        except ValueError as error:
            raise SystemExit(str(error)) from None
    print("Owner created.")

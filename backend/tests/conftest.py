import os

import pytest
from dotenv import load_dotenv
from sqlalchemy.engine import make_url

load_dotenv()
url = os.environ.get("TEST_DATABASE_URL", "")
if not url or not (make_url(url).database or "").endswith("_test"):
    raise RuntimeError("Set TEST_DATABASE_URL to a database whose name ends in _test")
os.environ["DATABASE_URL"] = url  # must happen before the app is imported
os.environ["JWT_SECRET"] = "test-only-secret-" + "x" * 32

from alembic import command
from alembic.config import Config

from app.db.session import SessionLocal, engine


@pytest.fixture(scope="session", autouse=True)
def schema():
    config = Config("alembic.ini")
    command.downgrade(config, "base")
    command.upgrade(config, "head")
    command.check(config)  # fails if models and migrations differ
    yield
    command.downgrade(config, "base")


@pytest.fixture
def db():
    with engine.connect() as connection:
        transaction = connection.begin()
        with SessionLocal(
            bind=connection, join_transaction_mode="create_savepoint"
        ) as session:
            yield session
        transaction.rollback()

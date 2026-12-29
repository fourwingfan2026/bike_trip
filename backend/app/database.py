import os
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import Engine, MetaData, create_engine, inspect
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

# Kept outside OneDrive, because syncing can lock or damage a database in use.
DEFAULT_DATABASE_URL = "sqlite:///C:/dev/bike_data/bike_trip.db"

engine = create_engine(os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL))
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def create_tables() -> None:
    """Create the database file and any missing tables."""
    if engine.url.get_backend_name() == "sqlite" and engine.url.database:
        Path(engine.url.database).parent.mkdir(parents=True, exist_ok=True)
    upgrade_users_table(engine)
    Base.metadata.create_all(engine)


def upgrade_users_table(engine: Engine) -> None:
    """Let email, phone and password be empty in a database made before they could.

    SQLite cannot change a column, so the table is copied into a new one.
    """
    if engine.url.get_backend_name() != "sqlite":
        return
    inspector = inspect(engine)
    if not inspector.has_table("users"):
        return
    columns = {column["name"]: column for column in inspector.get_columns("users")}
    if columns["email"]["nullable"]:
        return

    users = Base.metadata.tables["users"]
    replacement = users.to_metadata(MetaData(), name="users_new")
    names = ", ".join(column.name for column in users.columns)
    with engine.begin() as connection:
        connection.exec_driver_sql("DROP TABLE IF EXISTS users_new")
        replacement.create(connection)
        connection.exec_driver_sql(
            f"INSERT INTO users_new ({names}) SELECT {names} FROM users"
        )
        connection.exec_driver_sql("DROP TABLE users")
        connection.exec_driver_sql("ALTER TABLE users_new RENAME TO users")


def get_db() -> Iterator[Session]:
    with SessionLocal() as db:
        yield db

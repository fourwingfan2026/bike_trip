from sqlalchemy import create_engine, inspect, text

from app.database import Base, upgrade_users_table


def test_old_users_table_is_upgraded_without_losing_rows(tmp_path) -> None:
    engine = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE users (id INTEGER PRIMARY KEY, "
                "full_name VARCHAR(100) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE, "
                "phone VARCHAR(16) NOT NULL, password_hash VARCHAR(255) NOT NULL, "
                "created_at DATETIME NOT NULL)"
            )
        )
        connection.execute(
            text(
                "INSERT INTO users VALUES (7, 'Ravi', 'ravi@example.com', "
                "'+919876543210', 'hash', '2026-01-01 00:00:00')"
            )
        )

    upgrade_users_table(engine)
    upgrade_users_table(engine)  # A second start changes nothing.
    Base.metadata.create_all(engine)

    columns = {c["name"]: c for c in inspect(engine).get_columns("users")}
    assert columns["email"]["nullable"] and columns["password_hash"]["nullable"]
    with engine.connect() as connection:
        row = connection.execute(text("SELECT id, email FROM users")).one()
    assert tuple(row) == (7, "ravi@example.com")
    engine.dispose()

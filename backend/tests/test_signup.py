import pytest
from sqlalchemy import select

from app.models import User
from app.security import password_hasher

DETAILS = {
    "full_name": "Ravi Kumar",
    "email": "ravi@example.com",
    "phone": "+919876543210",
    "password": "correct-horse",
}


def test_signup_saves_user_with_hashed_password(client, db) -> None:
    response = client.post("/auth/signup", json=DETAILS)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "full_name", "email", "phone", "created_at"}
    assert body["email"] == DETAILS["email"]
    assert body["created_at"].endswith("Z")

    user = db.scalars(select(User)).one()
    assert user.password_hash != DETAILS["password"]
    assert password_hasher.verify(DETAILS["password"], user.password_hash)


def test_repeated_email_is_rejected_whatever_its_case(client, db) -> None:
    client.post("/auth/signup", json=DETAILS)
    response = client.post(
        "/auth/signup", json=DETAILS | {"email": "RAVI@Example.com"}
    )

    assert response.status_code == 409
    assert response.json() == {"detail": "Email already registered"}
    assert len(db.scalars(select(User)).all()) == 1


def test_phone_separators_are_removed(client) -> None:
    response = client.post(
        "/auth/signup", json=DETAILS | {"phone": "+91 98765-43210"}
    )

    assert response.json()["phone"] == "+919876543210"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("full_name", "   "),
        ("email", "not-an-email"),
        ("phone", "12345"),
        ("password", "short-1"),
    ],
)
def test_bad_details_are_rejected(client, db, field, value) -> None:
    response = client.post("/auth/signup", json=DETAILS | {field: value})

    assert response.status_code == 422
    assert response.json()["detail"][0]["loc"] == ["body", field]
    assert db.scalars(select(User)).all() == []


def test_errors_do_not_repeat_the_password(client) -> None:
    details = {k: v for k, v in DETAILS.items() if k != "email"}
    response = client.post("/auth/signup", json=details)

    assert response.status_code == 422
    assert DETAILS["password"] not in response.text

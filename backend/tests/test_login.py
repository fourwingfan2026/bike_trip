from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.models import UserSession

EMAIL = "ravi@example.com"
PASSWORD = "correct-horse"


@pytest.fixture(autouse=True)
def account(client) -> None:
    client.post(
        "/auth/signup",
        json={
            "full_name": "Ravi Kumar",
            "email": EMAIL,
            "phone": "+919876543210",
            "password": PASSWORD,
        },
    )


def log_in(client) -> dict[str, str]:
    """Log in and return the header that proves it."""
    response = client.post("/auth/login", json={"email": EMAIL, "password": PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def set_expiry(db, expires_at: datetime) -> None:
    db.scalars(select(UserSession)).one().expires_at = expires_at
    db.commit()


def test_login_returns_token_and_user(client, db) -> None:
    response = client.post(
        "/auth/login", json={"email": "RAVI@example.com", "password": PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == EMAIL
    assert "password" not in response.text
    session = db.scalars(select(UserSession)).one()
    assert session.token_hash != body["access_token"]


def test_wrong_password_and_unknown_email_look_the_same(client, db) -> None:
    wrong_password = client.post(
        "/auth/login", json={"email": EMAIL, "password": "wrong-horse"}
    )
    unknown_email = client.post(
        "/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}
    )

    assert wrong_password.status_code == unknown_email.status_code == 401
    assert wrong_password.json() == {"detail": "Incorrect email or password"}
    assert wrong_password.json() == unknown_email.json()
    assert db.scalars(select(UserSession)).all() == []


def test_me_returns_the_logged_in_user(client) -> None:
    response = client.get("/auth/me", headers=log_in(client))

    assert response.status_code == 200
    assert response.json()["email"] == EMAIL


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer made-up"}])
@pytest.mark.parametrize(("method", "path"), [("GET", "/auth/me"), ("POST", "/auth/logout")])
def test_missing_or_wrong_token_is_rejected(client, headers, method, path) -> None:
    assert client.request(method, path, headers=headers).status_code == 401


def test_logout_only_affects_that_device(client) -> None:
    phone, tablet = log_in(client), log_in(client)

    assert client.post("/auth/logout", headers=phone).status_code == 204
    assert client.get("/auth/me", headers=phone).status_code == 401
    assert client.get("/auth/me", headers=tablet).status_code == 200


def test_expired_login_is_rejected_then_cleaned_up(client, db) -> None:
    old = log_in(client)
    set_expiry(db, datetime.now(UTC) - timedelta(seconds=1))

    assert client.get("/auth/me", headers=old).status_code == 401
    log_in(client)
    assert len(db.scalars(select(UserSession)).all()) == 1


def test_using_the_app_renews_the_login(client, db) -> None:
    headers = log_in(client)
    set_expiry(db, datetime.now(UTC) + timedelta(days=2))

    client.get("/auth/me", headers=headers)

    expires_at = db.scalars(select(UserSession)).one().expires_at
    assert expires_at > datetime.now(UTC) + timedelta(days=29)


def test_login_is_renewed_at_most_once_a_day(client, db) -> None:
    headers = log_in(client)
    expires_at = datetime.now(UTC) + timedelta(days=29, hours=12)
    set_expiry(db, expires_at)

    client.get("/auth/me", headers=headers)

    assert db.scalars(select(UserSession)).one().expires_at == expires_at

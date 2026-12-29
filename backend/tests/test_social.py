from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.oidc import APPLE, GOOGLE

# Stands in for Google's and Apple's keys, so tests need no network.
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def providers(monkeypatch) -> None:
    monkeypatch.setenv("GOOGLE_CLIENT_IDS", "google-app")
    monkeypatch.setenv("APPLE_CLIENT_IDS", "com.example.biketrip")
    for provider in (GOOGLE, APPLE):
        monkeypatch.setattr(
            provider.keys,
            "get_signing_key_from_jwt",
            lambda token: SimpleNamespace(key=KEY.public_key()),
        )


def make_token(key=KEY, **changes) -> str:
    now = datetime.now(UTC)
    claims = {
        "iss": "https://accounts.google.com",
        "aud": "google-app",
        "sub": "google-123",
        "email": "Ravi@Example.com",
        "email_verified": True,
        "name": "Ravi Kumar",
        "iat": now,
        "exp": now + timedelta(minutes=5),
    } | changes
    return jwt.encode(claims, key, algorithm="RS256")


def apple_token(**changes) -> str:
    return make_token(
        **{
            "iss": "https://appleid.apple.com",
            "aud": "com.example.biketrip",
            "sub": "apple-123",
            "email_verified": "true",
            "nonce": "nonce-1",
        }
        | changes
    )


def google(client, token: str):
    return client.post("/auth/google", json={"id_token": token})


def apple(client, token: str, nonce: str = "nonce-1"):
    return client.post(
        "/auth/apple",
        json={"identity_token": token, "nonce": nonce, "full_name": "Ravi K"},
    )


def test_google_creates_an_account_once(client) -> None:
    first = google(client, make_token())
    second = google(client, make_token())

    assert first.status_code == second.status_code == 200
    assert first.json()["user"]["email"] == "ravi@example.com"
    assert first.json()["user"]["full_name"] == "Ravi Kumar"
    assert first.json()["user"]["id"] == second.json()["user"]["id"]


def test_apple_creates_an_account(client) -> None:
    response = apple(client, apple_token())

    assert response.status_code == 200
    assert response.json()["user"]["full_name"] == "Ravi K"


@pytest.mark.parametrize(
    "token",
    [
        make_token(aud="another-app"),
        make_token(iss="https://evil.example.com"),
        make_token(exp=datetime.now(UTC) - timedelta(minutes=5)),
        make_token(key=OTHER_KEY),
        "not-a-token",
    ],
    ids=["audience", "issuer", "expired", "signature", "garbage"],
)
def test_bad_google_tokens_are_rejected(client, token) -> None:
    assert google(client, token).status_code == 401


def test_apple_nonce_must_match(client) -> None:
    assert apple(client, apple_token(), nonce="different").status_code == 401


def test_unverified_email_is_not_stored(client) -> None:
    response = google(client, make_token(email_verified=False))

    assert response.json()["user"]["email"] is None


def test_email_of_a_password_account_is_not_taken_over(client) -> None:
    client.post(
        "/auth/signup",
        json={
            "full_name": "Ravi Kumar",
            "email": "ravi@example.com",
            "phone": "+919876543210",
            "password": "correct-horse",
        },
    )

    response = google(client, make_token())

    assert response.status_code == 409
    assert "access_token" not in response.json()


def test_unconfigured_provider_is_reported(client, monkeypatch) -> None:
    monkeypatch.delenv("GOOGLE_CLIENT_IDS")

    assert google(client, make_token()).status_code == 503

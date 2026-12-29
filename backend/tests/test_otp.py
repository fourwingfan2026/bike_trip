import re
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app import sms
from app.models import OtpCode, OtpSend, User

PHONE = "+919876543210"


@pytest.fixture(autouse=True)
def messages(monkeypatch) -> list[str]:
    """Collect text messages instead of sending them."""
    sent: list[str] = []
    monkeypatch.setattr(sms, "is_configured", lambda: True)
    monkeypatch.setattr(sms, "send_sms", lambda phone, text: sent.append(text))
    return sent


def ask(client, phone: str = PHONE):
    return client.post("/auth/otp/request", json={"phone": phone})


def verify(client, code: str, phone: str = PHONE):
    return client.post("/auth/otp/verify", json={"phone": phone, "code": code})


def code_in(message: str) -> str:
    return re.search(r"\d{6}", message).group()


def wrong(code: str) -> str:
    return f"{(int(code) + 1) % 1_000_000:06d}"


def age_sends(db, by: timedelta) -> None:
    for send in db.scalars(select(OtpSend)):
        send.sent_at -= by
    db.commit()


def test_code_creates_an_account_and_logs_in(client, db, messages) -> None:
    assert ask(client, "+91 98765-43210").status_code == 204
    code = code_in(messages[0])
    assert db.scalars(select(OtpCode)).one().code_hash != code

    response = verify(client, code)

    assert response.status_code == 200
    body = response.json()
    assert body["user"]["phone"] == PHONE
    assert body["user"]["email"] is None
    headers = {"Authorization": f"Bearer {body['access_token']}"}
    assert client.get("/auth/me", headers=headers).status_code == 200


def test_same_number_logs_in_to_the_same_account(client, db, messages) -> None:
    ask(client)
    first = verify(client, code_in(messages[0])).json()
    age_sends(db, timedelta(minutes=1))
    ask(client)
    second = verify(client, code_in(messages[1])).json()

    assert first["user"]["id"] == second["user"]["id"]


def test_does_not_log_in_to_a_password_account_with_that_number(
    client, db, messages
) -> None:
    other = client.post(
        "/auth/signup",
        json={
            "full_name": "Someone Else",
            "email": "else@example.com",
            "phone": PHONE,
            "password": "correct-horse",
        },
    ).json()
    ask(client)

    assert verify(client, code_in(messages[0])).json()["user"]["id"] != other["id"]


def test_code_works_once(client, messages) -> None:
    ask(client)
    code = code_in(messages[0])

    assert verify(client, code).status_code == 200
    assert verify(client, code).status_code == 400


def test_code_is_locked_after_five_wrong_guesses(client, db, messages) -> None:
    ask(client)
    code = code_in(messages[0])
    for _ in range(5):
        assert verify(client, wrong(code)).status_code == 400

    assert verify(client, code).status_code == 400
    assert db.scalars(select(User)).all() == []


def test_expired_code_is_rejected(client, db, messages) -> None:
    ask(client)
    db.scalars(select(OtpCode)).one().expires_at = datetime.now(UTC)
    db.commit()

    assert verify(client, code_in(messages[0])).status_code == 400


def test_must_wait_before_resending(client, messages) -> None:
    ask(client)
    response = ask(client)

    assert response.status_code == 429
    assert response.headers["Retry-After"] == "30"
    assert len(messages) == 1


def test_codes_per_number_are_limited_each_hour(client, db, messages) -> None:
    for _ in range(5):
        assert ask(client).status_code == 204
        age_sends(db, timedelta(minutes=1))

    assert ask(client).status_code == 429
    age_sends(db, timedelta(hours=1))
    assert ask(client).status_code == 204


def test_codes_per_caller_are_limited_across_numbers(client, messages) -> None:
    for number in range(20):
        assert ask(client, f"+9198765432{number:02d}").status_code == 204

    assert ask(client, "+919876540000").status_code == 429
    assert len(messages) == 20


def test_number_without_country_code_is_rejected(client, messages) -> None:
    assert ask(client, "9876543210").status_code == 422
    assert messages == []


def test_unconfigured_sms_is_reported(client, monkeypatch) -> None:
    monkeypatch.setattr(sms, "is_configured", lambda: False)

    assert ask(client).status_code == 503


def test_failed_message_is_reported(client, monkeypatch) -> None:
    def fail(phone, text):
        raise sms.SmsError

    monkeypatch.setattr(sms, "send_sms", fail)

    assert ask(client).status_code == 502

"""Sign up or log in with a code sent by text message."""

import secrets
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import delete, func, select, update

from app import sms
from app.dependencies import DbSession
from app.logins import start_session, user_for_identity
from app.models import OtpCode, OtpSend
from app.schemas import LoginResponse, OtpRequest, OtpVerifyRequest
from app.security import hash_password, verify_password

router = APIRouter(prefix="/auth/otp", tags=["auth"])

CODE_LIFETIME = timedelta(minutes=5)
MAX_ATTEMPTS = 5
RESEND_AFTER = timedelta(seconds=30)
LIMIT_WINDOW = timedelta(hours=1)
MAX_PER_PHONE = 5
# Stops one caller running up SMS charges by using many numbers.
MAX_PER_IP = 20


def too_many(detail: str, wait: timedelta) -> HTTPException:
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail,
        headers={"Retry-After": str(int(wait.total_seconds()))},
    )


@router.post("/request", status_code=status.HTTP_204_NO_CONTENT)
def request_code(details: OtpRequest, request: Request, db: DbSession) -> None:
    if not sms.is_configured():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Text messages are not configured"
        )
    now = datetime.now(UTC)
    phone = details.phone
    ip = request.client.host if request.client else "unknown"

    db.execute(delete(OtpSend).where(OtpSend.sent_at <= now - LIMIT_WINDOW))
    recent = db.scalar(
        select(func.count())
        .select_from(OtpSend)
        .where(OtpSend.phone == phone, OtpSend.sent_at > now - RESEND_AFTER)
    )
    if recent:
        db.rollback()
        raise too_many("Wait a moment before asking for another code", RESEND_AFTER)

    # Saved before counting, so that simultaneous requests are counted too.
    db.add(OtpSend(phone=phone, ip=ip, sent_at=now))
    db.flush()
    for column, value, limit in (
        (OtpSend.phone, phone, MAX_PER_PHONE),
        (OtpSend.ip, ip, MAX_PER_IP),
    ):
        count = db.scalar(
            select(func.count()).select_from(OtpSend).where(column == value)
        )
        if count > limit:
            db.rollback()
            raise too_many("Too many codes requested. Try again later.", LIMIT_WINDOW)

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.execute(delete(OtpCode).where(OtpCode.phone == phone))
    db.add(
        OtpCode(
            phone=phone, code_hash=hash_password(code), expires_at=now + CODE_LIFETIME
        )
    )
    db.commit()

    try:
        sms.send_sms(phone, f"Your Bike Trip code is {code}. It lasts 5 minutes.")
    except sms.SmsError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Could not send the text message"
        ) from error


@router.post("/verify")
def verify_code(details: OtpVerifyRequest, db: DbSession) -> LoginResponse:
    phone = details.phone
    wrong = HTTPException(status.HTTP_400_BAD_REQUEST, "Incorrect or expired code")

    # The attempt is counted before the code is checked, so that guesses sent at
    # the same moment cannot get past the limit.
    counted = db.execute(
        update(OtpCode)
        .where(
            OtpCode.phone == phone,
            OtpCode.attempts < MAX_ATTEMPTS,
            OtpCode.expires_at > datetime.now(UTC),
        )
        .values(attempts=OtpCode.attempts + 1)
    )
    db.commit()
    saved = db.get(OtpCode, phone)
    if not counted.rowcount or saved is None:
        raise wrong
    if not verify_password(details.code, saved.code_hash):
        raise wrong

    # A code works once: only the request that deletes it may log in.
    used = db.execute(
        delete(OtpCode).where(
            OtpCode.phone == phone, OtpCode.code_hash == saved.code_hash
        )
    )
    db.commit()
    if not used.rowcount:
        raise wrong
    return start_session(db, user_for_identity(db, "phone", phone, phone=phone))

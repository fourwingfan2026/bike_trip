"""Shared by every way of signing in."""

from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.dependencies import SESSION_LIFETIME
from app.models import Identity, User, UserSession
from app.schemas import LoginResponse, UserResponse
from app.security import create_token, hash_token


def start_session(db: Session, user: User) -> LoginResponse:
    now = datetime.now(UTC)
    db.execute(
        delete(UserSession).where(
            UserSession.user_id == user.id, UserSession.expires_at <= now
        )
    )
    token = create_token()
    db.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(token),
            expires_at=now + SESSION_LIFETIME,
        )
    )
    db.commit()
    return LoginResponse(access_token=token, user=UserResponse.model_validate(user))


def user_for_identity(
    db: Session,
    provider: str,
    subject: str,
    *,
    full_name: str | None = None,
    email: str | None = None,
    phone: str | None = None,
) -> User:
    """Return the account behind a proven identity, creating it the first time."""
    query = select(Identity).where(
        Identity.provider == provider, Identity.subject == subject
    )
    if identity := db.scalar(query):
        return identity.user

    # An email already in use is not linked automatically: password signup does not
    # check emails, so that account may belong to someone else.
    user = User(full_name=full_name, email=email, phone=phone)
    db.add(Identity(provider=provider, subject=subject, user=user))
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        # Either another request just created this identity, or the email is taken.
        if identity := db.scalar(query):
            return identity.user
        raise HTTPException(
            status.HTTP_409_CONFLICT, "An account with this email already exists"
        ) from error
    return user

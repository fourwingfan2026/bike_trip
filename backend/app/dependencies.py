from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, UserSession
from app.security import hash_token

SESSION_LIFETIME = timedelta(days=30)
# Renew at most once a day, to avoid a database write on every request.
RENEW_INTERVAL = timedelta(days=1)

bearer = HTTPBearer(auto_error=False)

DbSession = Annotated[Session, Depends(get_db)]


def get_current_session(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UserSession:
    """Find the login that the request's token belongs to, and keep it alive."""
    now = datetime.now(UTC)
    session = None
    if credentials:
        session = db.scalar(
            select(UserSession).where(
                UserSession.token_hash == hash_token(credentials.credentials),
                UserSession.expires_at > now,
            )
        )
    if session is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Not logged in",
            headers={"WWW-Authenticate": "Bearer"},
        )

    new_expiry = now + SESSION_LIFETIME
    if new_expiry - session.expires_at >= RENEW_INTERVAL:
        session.expires_at = new_expiry
        db.commit()
    return session


CurrentSession = Annotated[UserSession, Depends(get_current_session)]


def get_current_user(session: CurrentSession) -> User:
    return session.user


CurrentUser = Annotated[User, Depends(get_current_user)]

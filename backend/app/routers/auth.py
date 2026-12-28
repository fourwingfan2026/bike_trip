from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.dependencies import SESSION_LIFETIME, CurrentSession, CurrentUser, DbSession
from app.models import User, UserSession
from app.schemas import LoginRequest, LoginResponse, SignupRequest, UserResponse
from app.security import create_token, hash_password, hash_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
def signup(details: SignupRequest, db: DbSession) -> User:
    user = User(
        full_name=details.full_name,
        email=details.email,
        phone=details.phone,
        password_hash=hash_password(details.password.get_secret_value()),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as error:
        # Email is the only unique column, so the database rejected a repeat.
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Email already registered"
        ) from error
    db.refresh(user)
    return user


@router.post("/login")
def login(details: LoginRequest, db: DbSession) -> LoginResponse:
    user = db.scalar(select(User).where(User.email == details.email))
    password_hash = user.password_hash if user else None
    password_ok = verify_password(details.password.get_secret_value(), password_hash)
    if user is None or not password_ok:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Incorrect email or password"
        )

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


@router.get("/me", response_model=UserResponse)
def me(user: CurrentUser) -> User:
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(session: CurrentSession, db: DbSession) -> None:
    db.delete(session)
    db.commit()

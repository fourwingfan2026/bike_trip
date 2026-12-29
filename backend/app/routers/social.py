"""Sign up or log in with a Google or Apple account."""

from fastapi import APIRouter, HTTPException, status

from app.dependencies import DbSession
from app.logins import start_session, user_for_identity
from app.oidc import APPLE, GOOGLE, verify_token
from app.schemas import AppleLoginRequest, GoogleLoginRequest, LoginResponse

router = APIRouter(prefix="/auth", tags=["auth"])


def verified_email(claims: dict) -> str | None:
    # Apple sends this flag as text, Google as true or false.
    if str(claims.get("email_verified")).lower() != "true":
        return None
    email = claims.get("email")
    return email.lower() if email else None


@router.post("/google")
def google_login(details: GoogleLoginRequest, db: DbSession) -> LoginResponse:
    claims = verify_token(details.id_token, GOOGLE)
    user = user_for_identity(
        db,
        "google",
        claims["sub"],
        full_name=str(claims.get("name") or "")[:100] or None,
        email=verified_email(claims),
    )
    return start_session(db, user)


@router.post("/apple")
def apple_login(details: AppleLoginRequest, db: DbSession) -> LoginResponse:
    claims = verify_token(details.identity_token, APPLE)
    if claims.get("nonce") != details.nonce:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Apple sign-in was not accepted"
        )
    user = user_for_identity(
        db,
        "apple",
        claims["sub"],
        # The name is not in the token, so it is only as reliable as the app.
        full_name=details.full_name.strip()[:100] or None,
        email=verified_email(claims),
    )
    return start_session(db, user)

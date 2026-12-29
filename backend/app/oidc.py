"""Checks the signed tokens that Google and Apple give the app."""

from dataclasses import dataclass

import jwt
from fastapi import HTTPException, status

from app.config import env_list
from app.tls import system_certs


@dataclass(frozen=True)
class Provider:
    name: str
    issuers: tuple[str, ...]
    # Environment variable listing the client IDs that tokens may be issued to.
    audience_setting: str
    keys: jwt.PyJWKClient


GOOGLE = Provider(
    "Google",
    ("https://accounts.google.com", "accounts.google.com"),
    "GOOGLE_CLIENT_IDS",
    jwt.PyJWKClient(
        "https://www.googleapis.com/oauth2/v3/certs", timeout=5, ssl_context=system_certs
    ),
)
APPLE = Provider(
    "Apple",
    ("https://appleid.apple.com",),
    "APPLE_CLIENT_IDS",
    jwt.PyJWKClient(
        "https://appleid.apple.com/auth/keys", timeout=5, ssl_context=system_certs
    ),
)


def verify_token(token: str, provider: Provider) -> dict:
    """Return the token's contents if the provider signed it for this app."""
    audiences = env_list(provider.audience_setting)
    if not audiences:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            f"{provider.name} sign-in is not configured",
        )
    rejected = HTTPException(
        status.HTTP_401_UNAUTHORIZED, f"{provider.name} sign-in was not accepted"
    )
    try:
        claims = jwt.decode(
            token,
            provider.keys.get_signing_key_from_jwt(token).key,
            algorithms=["RS256"],
            audience=audiences,
            options={"require": ["exp", "iat", "aud", "iss", "sub"]},
            leeway=30,
        )
    except jwt.PyJWKClientConnectionError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            f"Could not reach {provider.name}. Try again.",
        ) from error
    except jwt.PyJWTError as error:
        raise rejected from error
    if claims["iss"] not in provider.issuers:
        raise rejected
    return claims

import hashlib
import secrets

from pwdlib import PasswordHash

password_hasher = PasswordHash.recommended()

# Checked when an email has no account, so that login takes the same time either
# way and does not reveal which emails are registered.
UNKNOWN_USER_HASH = password_hasher.hash(secrets.token_urlsafe())


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    matches = password_hasher.verify(password, password_hash or UNKNOWN_USER_HASH)
    return matches and password_hash is not None


def create_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    # A fast hash is safe here because tokens, unlike passwords, can't be guessed.
    return hashlib.sha256(token.encode()).hexdigest()

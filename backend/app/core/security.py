from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

hasher = PasswordHash.recommended()  # Argon2id
DUMMY_HASH = hasher.hash("timing-equaliser")
LIFETIMES = {"access": timedelta(minutes=15), "refresh": timedelta(days=7)}


def create_token(user_id: int, version: int, kind: str) -> str:
    claims = {"sub": str(user_id), "ver": version, "type": kind}
    claims["exp"] = datetime.now(UTC) + LIFETIMES[kind]
    return jwt.encode(claims, settings.jwt_secret.get_secret_value(), algorithm="HS256")


def read_token(token: str, kind: str) -> dict | None:
    try:
        claims = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "ver", "type"]},
        )
    except jwt.InvalidTokenError:
        return None
    return claims if claims["type"] == kind else None

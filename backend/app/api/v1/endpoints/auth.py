from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.api.deps import CurrentUser, Db, user_from_token
from app.core.config import settings
from app.core.rate_limit import limit_auth
from app.core.security import DUMMY_HASH, LIFETIMES, create_token, hasher
from app.models import User
from app.schemas.core import UserRead

router = APIRouter(prefix="/auth")
COOKIE = "refresh_token"
PATH = "/api/v1/auth"


class Login(BaseModel):
    username: str = Field(max_length=50)
    password: str = Field(max_length=128)


class PasswordChange(BaseModel):
    current_password: str = Field(max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


def access(user: User) -> dict[str, str]:
    token = create_token(user.id, user.token_version, "access")
    return {"access_token": token, "token_type": "bearer"}


@router.post("/login", dependencies=[Depends(limit_auth)])
def login(body: Login, response: Response, db: Db) -> dict[str, str]:
    user = db.scalar(select(User).where(User.username == body.username))
    valid = hasher.verify(body.password, user.password_hash if user else DUMMY_HASH)
    if not user or not valid or not user.is_active:
        raise HTTPException(401, "Incorrect username or password")
    response.set_cookie(
        COOKIE,
        create_token(user.id, user.token_version, "refresh"),
        max_age=int(LIFETIMES["refresh"].total_seconds()),
        path=PATH,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
    )
    return access(user)


@router.post("/refresh")
def refresh(db: Db, refresh_token: Annotated[str, Cookie()] = "") -> dict[str, str]:
    return access(user_from_token(db, refresh_token, "refresh"))


@router.get("/me", response_model=UserRead)
def me(user: CurrentUser) -> User:
    return user


@router.post("/logout", status_code=204)
def logout(user: CurrentUser, response: Response, db: Db) -> None:
    user.token_version += 1  # revokes every token issued so far
    db.commit()
    response.delete_cookie(COOKIE, path=PATH)


@router.post("/password", status_code=204, dependencies=[Depends(limit_auth)])
def change_password(
    body: PasswordChange, user: CurrentUser, response: Response, db: Db
) -> None:
    if not hasher.verify(body.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hasher.hash(body.new_password)
    logout(user, response, db)

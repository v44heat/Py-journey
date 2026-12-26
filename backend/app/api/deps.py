from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import read_token
from app.db.session import get_db
from app.models import User

Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)


def user_from_token(db: Session, token: str, kind: str) -> User:
    claims = read_token(token, kind)
    user = db.get(User, int(claims["sub"])) if claims else None
    if not user or not user.is_active or user.token_version != claims["ver"]:
        raise HTTPException(401, "Not authenticated")
    return user


def current_user(
    db: Db, auth: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]
) -> User:
    return user_from_token(db, auth.credentials if auth else "", "access")


CurrentUser = Annotated[User, Depends(current_user)]

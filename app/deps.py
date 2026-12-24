"""اعتماديات FastAPI المشتركة: جلب المتعلم من التوكن."""
from __future__ import annotations

from fastapi import Depends, Header, HTTPException, status

from .db import query_one
from .security import read_token


def _learner_from_header(authorization: str | None):
    if not authorization:
        return None
    token = authorization.removeprefix("Bearer ").strip()
    learner_id = read_token(token)
    if not learner_id:
        return None
    return query_one("SELECT id, name, avatar, goal, created_at FROM learners WHERE id = ?", (learner_id,))


def optional_learner(authorization: str | None = Header(default=None)):
    return _learner_from_header(authorization)


def current_learner(authorization: str | None = Header(default=None)):
    learner = _learner_from_header(authorization)
    if not learner:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="سجّل الدخول أولًا لحفظ تقدمك.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return learner

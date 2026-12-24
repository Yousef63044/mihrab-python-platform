"""تسجيل المتعلمين المحليين وتسجيل الدخول (بدون أي خدمة خارجية)."""
from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..db import execute, query_one
from ..deps import current_learner
from ..security import create_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


class SignupIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    password: str = Field(min_length=6, max_length=128)
    goal: str | None = Field(default=None, max_length=200)


class LoginIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    password: str = Field(min_length=1, max_length=128)


def _public(row) -> dict:
    return {"id": row["id"], "name": row["name"], "avatar": row["avatar"], "goal": row["goal"], "created_at": row["created_at"]}


@router.post("/signup", status_code=201)
def signup(payload: SignupIn):
    name = payload.name.strip()
    if query_one("SELECT id FROM learners WHERE name = ? COLLATE NOCASE", (name,)):
        raise HTTPException(status_code=409, detail="هذا الاسم مستخدم بالفعل، اختر اسمًا آخر.")
    try:
        learner_id = execute(
            "INSERT INTO learners (name, password_hash, goal, avatar) VALUES (?, ?, ?, ?)",
            (name, hash_password(payload.password), payload.goal, "🐍"),
        )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="هذا الاسم مستخدم بالفعل، اختر اسمًا آخر.")
    row = query_one("SELECT * FROM learners WHERE id = ?", (learner_id,))
    return {"token": create_token(learner_id), "learner": _public(row)}


@router.post("/login")
def login(payload: LoginIn):
    row = query_one("SELECT * FROM learners WHERE name = ? COLLATE NOCASE", (payload.name.strip(),))
    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="الاسم أو كلمة المرور غير صحيحة.")
    return {"token": create_token(row["id"]), "learner": _public(row)}


@router.get("/me")
def me(learner=Depends(current_learner)):
    return {"learner": _public(learner)}

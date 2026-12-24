"""واجهة التقدم وواجهة تشغيل الأكواد (الملعب)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..config import ALLOW_CODE_EXEC, APP_NAME
from ..deps import current_learner, optional_learner
from ..progress import summary
from ..runner import run_code

router = APIRouter(prefix="/api", tags=["progress"])


@router.get("/progress/summary")
def get_summary(learner=Depends(current_learner)):
    return summary(learner["id"])


@router.get("/progress/next")
def get_next(learner=Depends(current_learner)):
    from ..progress import next_lesson_id

    lesson_id = next_lesson_id(learner["id"])
    return {"lesson_id": lesson_id}


class RunIn(BaseModel):
    code: str = Field(max_length=20_000)
    stdin: str = Field(default="", max_length=4_000)


@router.post("/playground/run")
def playground_run(payload: RunIn, learner=Depends(optional_learner)):
    if not ALLOW_CODE_EXEC:
        raise HTTPException(status_code=403, detail="تشغيل الأكواد معطّل على هذا الخادم.")
    return run_code(payload.code, payload.stdin)


@router.get("/health")
def health():
    return {"status": "ok", "app": APP_NAME, "code_exec": ALLOW_CODE_EXEC}

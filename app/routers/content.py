"""واجهات المحتوى: المسار، الوحدات، الدروس، التمارين والتصحيح."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..db import execute, query_all, query_one
from ..deps import current_learner, optional_learner
from ..grading import grade, loads

router = APIRouter(prefix="/api", tags=["content"])


def _progress_map(learner_id: int | None) -> dict[int, dict]:
    if not learner_id:
        return {}
    rows = query_all("SELECT lesson_id, status, score FROM lesson_progress WHERE learner_id = ?", (learner_id,))
    return {r["lesson_id"]: {"status": r["status"], "score": r["score"]} for r in rows}


def _course_row(row) -> dict:
    return dict(row)


@router.get("/courses")
def list_courses(learner=Depends(optional_learner)):
    courses = query_all("SELECT * FROM courses ORDER BY order_index")
    progress = _progress_map(learner["id"] if learner else None)
    out = []
    for course in courses:
        modules = query_all("SELECT id FROM modules WHERE course_id = ?", (course["id"],))
        module_ids = [m["id"] for m in modules]
        lesson_ids: list[int] = []
        for mid in module_ids:
            lesson_ids += [r["id"] for r in query_all("SELECT id FROM lessons WHERE module_id = ?", (mid,))]
        done = sum(1 for lid in lesson_ids if progress.get(lid, {}).get("status") == "completed")
        out.append(
            {
                **_course_row(course),
                "modules_count": len(module_ids),
                "lessons_count": len(lesson_ids),
                "completed_count": done,
                "progress_percent": round(done / len(lesson_ids) * 100) if lesson_ids else 0,
            }
        )
    return {"courses": out}


@router.get("/courses/{slug}")
def get_course(slug: str, learner=Depends(optional_learner)):
    course = query_one("SELECT * FROM courses WHERE slug = ?", (slug,))
    if not course:
        raise HTTPException(status_code=404, detail="المسار غير موجود.")
    progress = _progress_map(learner["id"] if learner else None)
    modules_out, total, done_total = [], 0, 0
    for module in query_all("SELECT * FROM modules WHERE course_id = ? ORDER BY order_index", (course["id"],)):
        lessons_out, done = [], 0
        for lesson in query_all("SELECT * FROM lessons WHERE module_id = ? ORDER BY order_index", (module["id"],)):
            state = progress.get(lesson["id"], {})
            exercise_count = query_one("SELECT COUNT(*) AS n FROM exercises WHERE lesson_id = ?", (lesson["id"],))["n"]
            if state.get("status") == "completed":
                done += 1
            lessons_out.append(
                {
                    "id": lesson["id"],
                    "slug": lesson["slug"],
                    "title": lesson["title"],
                    "summary": lesson["summary"],
                    "minutes": lesson["minutes"],
                    "order_index": lesson["order_index"],
                    "exercise_count": exercise_count,
                    "status": state.get("status", "new"),
                    "score": state.get("score", 0),
                }
            )
        total += len(lessons_out)
        done_total += done
        modules_out.append(
            {
                **dict(module),
                "lessons": lessons_out,
                "lessons_count": len(lessons_out),
                "completed_count": done,
                "progress_percent": round(done / len(lessons_out) * 100) if lessons_out else 0,
            }
        )
    return {
        "course": {
            **dict(course),
            "modules": modules_out,
            "lessons_count": total,
            "completed_count": done_total,
            "progress_percent": round(done_total / total * 100) if total else 0,
        }
    }


def _exercise_payload(row, solved: bool) -> dict:
    return {
        "id": row["id"],
        "kind": row["kind"],
        "prompt": row["prompt"],
        "hint": row["hint"],
        "points": row["points"],
        "starter_code": row["starter_code"],
        "options": loads(row["options"], []),
        "order_index": row["order_index"],
        "solved": solved,
        "solution": row["solution"] if solved else None,
        "explanation": row["explanation"] if solved else None,
    }


@router.get("/lessons/{lesson_id}")
def get_lesson(lesson_id: int, learner=Depends(optional_learner)):
    lesson = query_one("SELECT * FROM lessons WHERE id = ?", (lesson_id,))
    if not lesson:
        raise HTTPException(status_code=404, detail="الدرس غير موجود.")
    module = query_one("SELECT * FROM modules WHERE id = ?", (lesson["module_id"],))
    course = query_one("SELECT * FROM courses WHERE id = ?", (module["course_id"],))
    learner_id = learner["id"] if learner else None
    solved_ids = set()
    if learner_id:
        solved_ids = {
            r["exercise_id"]
            for r in query_all("SELECT DISTINCT exercise_id FROM attempts WHERE learner_id = ? AND is_correct = 1", (learner_id,))
        }
    exercises = [
        _exercise_payload(row, row["id"] in solved_ids)
        for row in query_all("SELECT * FROM exercises WHERE lesson_id = ? ORDER BY order_index", (lesson_id,))
    ]
    state = {}
    if learner_id:
        row = query_one("SELECT status, score FROM lesson_progress WHERE learner_id = ? AND lesson_id = ?", (learner_id, lesson_id))
        state = {"status": row["status"], "score": row["score"]} if row else {"status": "new", "score": 0}
    siblings = query_all("SELECT id, title, order_index FROM lessons WHERE module_id = ? ORDER BY order_index", (lesson["module_id"],))
    idx = [s["id"] for s in siblings].index(lesson_id)
    return {
        "lesson": {
            **dict(lesson),
            "content": loads(lesson["content"], []),
            "objectives": loads(lesson["objectives"], []),
        },
        "module": {k: module[k] for k in ("id", "title", "level", "icon")},
        "course": {k: course[k] for k in ("id", "slug", "title")},
        "exercises": exercises,
        "progress": state,
        "prev_lesson_id": siblings[idx - 1]["id"] if idx > 0 else None,
        "next_lesson_id": siblings[idx + 1]["id"] if idx + 1 < len(siblings) else None,
    }


class AnswerIn(BaseModel):
    index: int | None = None
    text: str | None = None
    code: str | None = None
    stdin: str | None = None


@router.post("/exercises/{exercise_id}/answer")
def answer(exercise_id: int, payload: AnswerIn, learner=Depends(current_learner)):
    exercise = query_one("SELECT * FROM exercises WHERE id = ?", (exercise_id,))
    if not exercise:
        raise HTTPException(status_code=404, detail="التمرين غير موجود.")
    data = {
        "kind": exercise["kind"],
        "points": exercise["points"],
        "answer": loads(exercise["answer"], {}),
    }
    submitted = {
        "index": payload.index,
        "text": payload.text or "",
        "code": payload.code or "",
        "stdin": payload.stdin or "",
    }
    result = grade(data, submitted)

    first_solve = not query_one(
        "SELECT id FROM attempts WHERE learner_id = ? AND exercise_id = ? AND is_correct = 1",
        (learner["id"], exercise_id),
    )
    earned = result["score"] if first_solve else 0
    execute(
        "INSERT INTO attempts (learner_id, exercise_id, lesson_id, answer, is_correct, score, feedback)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            learner["id"],
            exercise_id,
            exercise["lesson_id"],
            json.dumps(submitted, ensure_ascii=False),
            int(result["is_correct"]),
            earned,
            result["feedback"],
        ),
    )
    if earned:
        from ..progress import add_xp

        add_xp(learner["id"], earned)

    solution = None
    if result["is_correct"]:
        solution = exercise["solution"] or _fallback_solution(exercise)

    return {
        **result,
        "points_earned": earned,
        "first_solve": first_solve,
        "solution": solution,
        "explanation": exercise["explanation"] if result["is_correct"] else None,
    }


def _fallback_solution(exercise) -> str | None:
    """حل بديل للتمارين التي لا تحتوي كودًا: نص الخيار الصحيح أو الإجابة المقبولة."""
    spec = loads(exercise["answer"], {})
    if exercise["kind"] == "mcq":
        options = loads(exercise["options"], [])
        index = spec.get("index")
        if index is not None and 0 <= int(index) < len(options):
            return f"# الإجابة الصحيحة: {options[int(index)]}"
    if exercise["kind"] == "fill" and spec.get("accepted"):
        return f"# الإجابة المقبولة: {spec['accepted'][0]}"
    return None


@router.post("/lessons/{lesson_id}/complete")
def complete_lesson(lesson_id: int, learner=Depends(current_learner)):
    lesson = query_one("SELECT * FROM lessons WHERE id = ?", (lesson_id,))
    if not lesson:
        raise HTTPException(status_code=404, detail="الدرس غير موجود.")
    total = query_one("SELECT COUNT(*) AS n FROM exercises WHERE lesson_id = ?", (lesson_id,))["n"]
    solved = query_one(
        "SELECT COUNT(DISTINCT exercise_id) AS n FROM attempts WHERE learner_id = ? AND lesson_id = ? AND is_correct = 1",
        (learner["id"], lesson_id),
    )["n"]
    score = round(solved / total * 100) if total else 100
    execute(
        "INSERT INTO lesson_progress (learner_id, lesson_id, status, score, completed_at, updated_at)"
        " VALUES (?, ?, 'completed', ?, datetime('now'), datetime('now'))"
        " ON CONFLICT(learner_id, lesson_id) DO UPDATE SET"
        " status = 'completed', score = MAX(score, excluded.score), completed_at = COALESCE(completed_at, datetime('now')),"
        " updated_at = datetime('now')",
        (learner["id"], lesson_id, score),
    )
    from ..progress import add_xp

    add_xp(learner["id"], 15)
    return {"ok": True, "status": "completed", "score": score, "solved": solved, "total": total}

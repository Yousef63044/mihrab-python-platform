"""حساب التقدم: نقاط الخبرة، السلسلة اليومية، والملخص العام."""
from __future__ import annotations

from datetime import date, timedelta

from .db import execute, query_all, query_one


def today() -> str:
    return date.today().isoformat()


def add_xp(learner_id: int, points: int) -> None:
    if points <= 0:
        return
    execute(
        "INSERT INTO activity (learner_id, day, xp) VALUES (?, ?, ?)"
        " ON CONFLICT(learner_id, day) DO UPDATE SET xp = xp + excluded.xp",
        (learner_id, today(), int(points)),
    )


def streak_days(learner_id: int) -> int:
    rows = query_all("SELECT day FROM activity WHERE learner_id = ? ORDER BY day DESC LIMIT 400", (learner_id,))
    days = {r["day"] for r in rows}
    if not days:
        return 0
    cursor = date.today()
    if cursor.isoformat() not in days:
        cursor -= timedelta(days=1)
        if cursor.isoformat() not in days:
            return 0
    streak = 0
    while cursor.isoformat() in days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def summary(learner_id: int) -> dict:
    total_lessons = query_one("SELECT COUNT(*) AS n FROM lessons")["n"]
    completed = query_one(
        "SELECT COUNT(*) AS n FROM lesson_progress WHERE learner_id = ? AND status = 'completed'", (learner_id,)
    )["n"]
    solved = query_one(
        "SELECT COUNT(DISTINCT exercise_id) AS n FROM attempts WHERE learner_id = ? AND is_correct = 1", (learner_id,)
    )["n"]
    total_exercises = query_one("SELECT COUNT(*) AS n FROM exercises")["n"]
    xp = query_one("SELECT COALESCE(SUM(xp), 0) AS n FROM activity WHERE learner_id = ?", (learner_id,))["n"]
    attempts = query_one("SELECT COUNT(*) AS n FROM attempts WHERE learner_id = ?", (learner_id,))["n"]

    modules = []
    for module in query_all("SELECT * FROM modules ORDER BY order_index"):
        lessons = query_all("SELECT id FROM lessons WHERE module_id = ?", (module["id"],))
        ids = [l["id"] for l in lessons]
        done = 0
        for lid in ids:
            row = query_one(
                "SELECT status FROM lesson_progress WHERE learner_id = ? AND lesson_id = ? AND status = 'completed'",
                (learner_id, lid),
            )
            done += 1 if row else 0
        modules.append(
            {
                "id": module["id"],
                "title": module["title"],
                "icon": module["icon"],
                "level": module["level"],
                "lessons_count": len(ids),
                "completed_count": done,
                "progress_percent": round(done / len(ids) * 100) if ids else 0,
            }
        )

    recent = [
        {
            "lesson_id": r["lesson_id"],
            "lesson_title": r["lesson_title"],
            "is_correct": bool(r["is_correct"]),
            "score": r["score"],
            "created_at": r["created_at"],
        }
        for r in query_all(
            "SELECT a.lesson_id, l.title AS lesson_title, a.is_correct, a.score, a.created_at"
            " FROM attempts a JOIN lessons l ON l.id = a.lesson_id"
            " WHERE a.learner_id = ? ORDER BY a.id DESC LIMIT 8",
            (learner_id,),
        )
    ]

    return {
        "lessons_total": total_lessons,
        "lessons_completed": completed,
        "progress_percent": round(completed / total_lessons * 100) if total_lessons else 0,
        "exercises_total": total_exercises,
        "exercises_solved": solved,
        "xp": xp,
        "level": 1 + xp // 250,
        "streak": streak_days(learner_id),
        "attempts": attempts,
        "modules": modules,
        "recent": recent,
        "next_lesson_id": next_lesson_id(learner_id),
    }


def next_lesson_id(learner_id: int) -> int | None:
    row = query_one(
        "SELECT l.id FROM lessons l"
        " JOIN modules m ON m.id = l.module_id"
        " LEFT JOIN lesson_progress p ON p.lesson_id = l.id AND p.learner_id = ?"
        " WHERE p.status IS NULL OR p.status != 'completed'"
        " ORDER BY m.order_index, l.order_index LIMIT 1",
        (learner_id,),
    )
    return row["id"] if row else None

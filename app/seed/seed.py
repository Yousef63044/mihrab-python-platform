"""تحميل المنهج إلى قاعدة البيانات + حساب تجريبي جاهز."""
from __future__ import annotations

import json

from ..db import execute, is_empty, query_one
from ..security import hash_password
from . import curriculum_applied, curriculum_basics, curriculum_core, curriculum_web

COURSE = {
    "slug": "python-arabic",
    "title": "بايثون من الصفر إلى الاحتراف",
    "subtitle": "مسار عربي كامل في ٨ وحدات و٢٤ درسًا",
    "description": "من أول سطر طباعة إلى واجهة برمجية وقاعدة بيانات ومشروع منشور. كل درس فيه أمثلة تعمل، وتمارين تُصحَّح فورًا، وتقدّم محفوظ على حسابك.",
    "level": "من المبتدئ إلى المتقدم",
    "icon": "🐍",
}

DEMO_NAME = "زائر"
DEMO_PASSWORD = "python1234"

MODULES = (
    curriculum_basics.MODULES
    + curriculum_core.MODULES
    + curriculum_applied.MODULES
    + curriculum_web.MODULES
)


def _clean_blocks(blocks: list) -> list:
    cleaned = []
    for block in blocks:
        item = dict(block)
        if "code" in item:
            item["code"] = item["code"].strip("\n")
        if "text" in item:
            item["text"] = item["text"].strip()
        cleaned.append(item)
    return cleaned


def load_curriculum() -> None:
    course_id = execute(
        "INSERT INTO courses (slug, title, subtitle, description, level, icon, order_index) VALUES (?, ?, ?, ?, ?, ?, 0)",
        (COURSE["slug"], COURSE["title"], COURSE["subtitle"], COURSE["description"], COURSE["level"], COURSE["icon"]),
    )
    for m_index, module in enumerate(MODULES):
        module_id = execute(
            "INSERT INTO modules (course_id, slug, title, subtitle, description, level, icon, order_index)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                course_id,
                module["slug"],
                module["title"],
                module["subtitle"],
                module["description"],
                module["level"],
                module["icon"],
                m_index,
            ),
        )
        for l_index, lesson in enumerate(module["lessons"]):
            lesson_id = execute(
                "INSERT INTO lessons (module_id, slug, title, summary, minutes, order_index, content, objectives)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    module_id,
                    lesson["slug"],
                    lesson["title"],
                    lesson["summary"],
                    lesson.get("minutes", 15),
                    l_index,
                    json.dumps(_clean_blocks(lesson["content"]), ensure_ascii=False),
                    json.dumps(lesson["objectives"], ensure_ascii=False),
                ),
            )
            for e_index, exercise in enumerate(lesson["exercises"]):
                execute(
                    "INSERT INTO exercises (lesson_id, order_index, kind, prompt, hint, explanation, points,"
                    " starter_code, solution, options, answer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        lesson_id,
                        e_index,
                        exercise["kind"],
                        exercise["prompt"].strip(),
                        exercise.get("hint"),
                        exercise.get("explanation"),
                        exercise.get("points", 10),
                        exercise.get("starter_code"),
                        exercise.get("solution"),
                        json.dumps(exercise.get("options", []), ensure_ascii=False),
                        json.dumps(exercise.get("answer", {}), ensure_ascii=False),
                    ),
                )


def ensure_demo_learner() -> None:
    if query_one("SELECT id FROM learners WHERE name = ?", (DEMO_NAME,)):
        return
    execute(
        "INSERT INTO learners (name, password_hash, avatar, goal) VALUES (?, ?, ?, ?)",
        (DEMO_NAME, hash_password(DEMO_PASSWORD), "🎓", "طالب تطوير ويب يستعد لمنحة تركية"),
    )


def seed_if_empty() -> None:
    if is_empty():
        load_curriculum()
    ensure_demo_learner()

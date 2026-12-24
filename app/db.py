"""طبقة قاعدة البيانات: SQLite + مخطط واضح + دوال مساعدة صغيرة."""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from typing import Any, Iterable

from .config import DB_PATH

SCHEMA = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS learners (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    avatar        TEXT NOT NULL DEFAULT '🐍',
    goal          TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS courses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    slug        TEXT NOT NULL UNIQUE,
    title       TEXT NOT NULL,
    subtitle    TEXT NOT NULL,
    description TEXT NOT NULL,
    level       TEXT NOT NULL,
    icon        TEXT NOT NULL DEFAULT '🐍',
    order_index INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS modules (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    slug        TEXT NOT NULL,
    title       TEXT NOT NULL,
    subtitle    TEXT NOT NULL,
    description TEXT NOT NULL,
    level       TEXT NOT NULL,
    icon        TEXT NOT NULL DEFAULT '📘',
    order_index INTEGER NOT NULL DEFAULT 0,
    UNIQUE (course_id, slug)
);

CREATE TABLE IF NOT EXISTS lessons (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    module_id   INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
    slug        TEXT NOT NULL,
    title       TEXT NOT NULL,
    summary     TEXT NOT NULL,
    minutes     INTEGER NOT NULL DEFAULT 15,
    order_index INTEGER NOT NULL DEFAULT 0,
    content     TEXT NOT NULL DEFAULT '[]',
    objectives  TEXT NOT NULL DEFAULT '[]',
    UNIQUE (module_id, slug)
);

CREATE TABLE IF NOT EXISTS exercises (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    lesson_id       INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    order_index     INTEGER NOT NULL DEFAULT 0,
    kind            TEXT NOT NULL,              -- mcq | fill | output | free
    prompt          TEXT NOT NULL,
    hint            TEXT,
    explanation     TEXT,
    points          INTEGER NOT NULL DEFAULT 10,
    starter_code    TEXT,
    solution        TEXT,
    options         TEXT NOT NULL DEFAULT '[]', -- JSON: ["...", "..."]
    answer          TEXT NOT NULL DEFAULT '{}'  -- JSON: {"index":1} | {"accepted":["..."]} | {"output":"..."}
);

CREATE TABLE IF NOT EXISTS lesson_progress (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id   INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    lesson_id    INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    status       TEXT NOT NULL DEFAULT 'in_progress',  -- in_progress | completed
    score        INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (learner_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS attempts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id  INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    lesson_id   INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    answer      TEXT NOT NULL DEFAULT '{}',
    is_correct  INTEGER NOT NULL DEFAULT 0,
    score       INTEGER NOT NULL DEFAULT 0,
    feedback    TEXT,
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    learner_id INTEGER NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
    day        TEXT NOT NULL,                 -- YYYY-MM-DD
    xp         INTEGER NOT NULL DEFAULT 0,
    UNIQUE (learner_id, day)
);

CREATE INDEX IF NOT EXISTS idx_modules_course   ON modules(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_lessons_module   ON lessons(module_id, order_index);
CREATE INDEX IF NOT EXISTS idx_exercises_lesson ON exercises(lesson_id, order_index);
CREATE INDEX IF NOT EXISTS idx_attempts_learner ON attempts(learner_id, created_at);
CREATE INDEX IF NOT EXISTS idx_progress_learner ON lesson_progress(learner_id);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def session():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with session() as conn:
        conn.executescript(SCHEMA)


def query_all(sql: str, params: Iterable[Any] = ()) -> list[sqlite3.Row]:
    with session() as conn:
        return conn.execute(sql, tuple(params)).fetchall()


def query_one(sql: str, params: Iterable[Any] = ()) -> sqlite3.Row | None:
    with session() as conn:
        return conn.execute(sql, tuple(params)).fetchone()


def execute(sql: str, params: Iterable[Any] = ()) -> int:
    with session() as conn:
        cur = conn.execute(sql, tuple(params))
        return cur.lastrowid or 0


def is_empty() -> bool:
    row = query_one("SELECT COUNT(*) AS n FROM courses")
    return not row or row["n"] == 0

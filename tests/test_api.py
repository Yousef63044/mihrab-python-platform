"""اختبارات الواجهة البرمجية — تشغيل: pytest -q"""
from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

TMP_DB = Path(tempfile.mkdtemp(prefix="pylab-test-")) / "test.db"
os.environ["PYLAB_DB"] = str(TMP_DB)
os.environ["PYLAB_DATA_DIR"] = str(TMP_DB.parent)
os.environ["PYLAB_SECRET"] = "test-secret-key"
os.environ["PYLAB_ALLOW_CODE_EXEC"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="session")
def token(client):
    response = client.post("/api/auth/signup", json={"name": "متعلم اختبار", "password": "secret123", "goal": "اختبار"})
    assert response.status_code == 201, response.text
    return response.json()["token"]


@pytest.fixture(scope="session")
def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_health(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"


def test_seed_loaded(client):
    courses = client.get("/api/courses").json()["courses"]
    assert len(courses) == 1
    assert courses[0]["lessons_count"] == 24
    course = client.get(f"/api/courses/{courses[0]['slug']}").json()["course"]
    assert len(course["modules"]) == 8


def test_lesson_hides_solutions(client):
    lesson_id = client.get("/api/courses/python-arabic").json()["course"]["modules"][0]["lessons"][0]["id"]
    body = client.get(f"/api/lessons/{lesson_id}").json()
    assert body["lesson"]["content"]
    assert body["exercises"]
    assert all(ex["solution"] is None for ex in body["exercises"])
    assert body["next_lesson_id"] is not None


def test_auth_required_for_answers(client):
    lesson_id = client.get("/api/courses/python-arabic").json()["course"]["modules"][0]["lessons"][0]["id"]
    exercise_id = client.get(f"/api/lessons/{lesson_id}").json()["exercises"][0]["id"]
    response = client.post(f"/api/exercises/{exercise_id}/answer", json={"index": 0})
    assert response.status_code == 401


def test_login_roundtrip(client, token):
    bad = client.post("/api/auth/login", json={"name": "متعلم اختبار", "password": "wrong"})
    assert bad.status_code == 401
    good = client.post("/api/auth/login", json={"name": "متعلم اختبار", "password": "secret123"})
    assert good.status_code == 200
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {good.json()['token']}"})
    assert me.json()["learner"]["name"] == "متعلم اختبار"


def test_demo_learner_exists(client):
    response = client.post("/api/auth/login", json={"name": "زائر", "password": "python1234"})
    assert response.status_code == 200


def test_mcq_grading_and_progress(client, auth):
    course = client.get("/api/courses/python-arabic", headers=auth).json()["course"]
    lesson_id = course["modules"][0]["lessons"][0]["id"]
    lesson = client.get(f"/api/lessons/{lesson_id}", headers=auth).json()
    exercise = lesson["exercises"][0]
    assert exercise["kind"] == "mcq"

    wrong = client.post(f"/api/exercises/{exercise['id']}/answer", json={"index": 0}, headers=auth).json()
    assert wrong["is_correct"] is False

    right = client.post(f"/api/exercises/{exercise['id']}/answer", json={"index": 2}, headers=auth).json()
    assert right["is_correct"] is True
    assert right["points_earned"] > 0
    assert right["solution"]

    repeat = client.post(f"/api/exercises/{exercise['id']}/answer", json={"index": 2}, headers=auth).json()
    assert repeat["is_correct"] is True
    assert repeat["points_earned"] == 0  # لا نقاط مكرّرة

    done = client.post(f"/api/lessons/{lesson_id}/complete", headers=auth).json()
    assert done["status"] == "completed"
    summary = client.get("/api/progress/summary", headers=auth).json()
    assert summary["lessons_completed"] >= 1
    assert summary["xp"] > 0
    assert summary["streak"] >= 1


def test_fill_blank_grading(client, auth):
    course = client.get("/api/courses/python-arabic", headers=auth).json()["course"]
    lesson_id = course["modules"][0]["lessons"][0]["id"]
    lesson = client.get(f"/api/lessons/{lesson_id}", headers=auth).json()
    fill = next(ex for ex in lesson["exercises"] if ex["kind"] == "fill")
    result = client.post(f"/api/exercises/{fill['id']}/answer", json={"text": "  Print "}, headers=auth).json()
    assert result["is_correct"] is True  # يتجاهل المسافات وحالة الأحرف


def test_code_output_grading(client, auth):
    course = client.get("/api/courses/python-arabic", headers=auth).json()["course"]
    lesson_id = course["modules"][0]["lessons"][0]["id"]
    lesson = client.get(f"/api/lessons/{lesson_id}", headers=auth).json()
    code_ex = next(ex for ex in lesson["exercises"] if ex["kind"] == "output")
    good = client.post(
        f"/api/exercises/{code_ex['id']}/answer",
        json={"code": 'print("بايثون")\nprint("سهلة")\nprint("وممتعة")'},
        headers=auth,
    ).json()
    assert good["is_correct"] is True, good

    bad = client.post(f"/api/exercises/{code_ex['id']}/answer", json={"code": 'print("خطأ")'}, headers=auth).json()
    assert bad["is_correct"] is False


def test_playground_runs_and_reports_errors(client):
    ok = client.post("/api/playground/run", json={"code": "print(2 + 2)"}).json()
    assert ok["ok"] and ok["stdout"].strip() == "4"
    err = client.post("/api/playground/run", json={"code": "print(1/0)"}).json()
    assert err["ok"] is False and "ZeroDivisionError" in err["stderr"]
    loop = client.post("/api/playground/run", json={"code": "while True:\n    pass"}).json()
    assert loop["timed_out"] is True


def test_static_frontend_served(client):
    page = client.get("/")
    assert page.status_code == 200
    assert "مِحراب بايثون" in page.text
    css = client.get("/assets/styles.css")
    assert css.status_code == 200


def test_unknown_route_404(client):
    assert client.get("/api/nope").status_code == 404

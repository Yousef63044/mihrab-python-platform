"""تصحيح تمارين المتعلم: اختيار من متعدد، إكمال فراغ، ومخرجات كود."""
from __future__ import annotations

import json
import re
import unicodedata

from .runner import run_code

ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def normalize(text: str) -> str:
    """توحيد النص للمقارنة: تشكيل، مسافات، علامات ترقيم عربية، أرقام هندية."""
    text = unicodedata.normalize("NFKC", text or "").translate(ARABIC_DIGITS)
    text = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", text)  # تشكيل وتطويل
    text = text.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه")
    text = re.sub(r"\s+", " ", text).strip().lower()
    return text.strip(" .،,;؛:!؟?")


def normalize_output(text: str) -> str:
    """مقارنة مخرجات الكود: نتجاهل المسافات الزائدة في نهاية الأسطر والأسطر الفارغة."""
    lines = [line.rstrip() for line in (text or "").replace("\r\n", "\n").split("\n")]
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def grade(exercise: dict, answer: dict) -> dict:
    """يعيد {is_correct, score, feedback, detail}."""
    kind = exercise["kind"]
    points = int(exercise.get("points") or 10)
    spec = exercise.get("answer") or {}

    if kind == "mcq":
        chosen = answer.get("index")
        correct = spec.get("index")
        ok = chosen is not None and int(chosen) == int(correct)
        feedback = "إجابة صحيحة." if ok else "ليست الإجابة الصحيحة."
        return _result(ok, points, feedback)

    if kind == "fill":
        given = normalize(str(answer.get("text", "")))
        accepted = [normalize(str(a)) for a in spec.get("accepted", [])]
        ok = bool(given) and given in accepted
        feedback = "أحسنت، الفراغ صحيح." if ok else "الفراغ غير صحيح، راجع الصيغة المطلوبة."
        return _result(ok, points, feedback)

    if kind == "output":
        code = str(answer.get("code", "")).strip()
        if not code:
            return _result(False, 0, "لم تكتب أي كود بعد.")
        expected = normalize_output(str(spec.get("output", "")))
        run = run_code(code, str(answer.get("stdin", "")))
        actual = normalize_output(run["stdout"])
        ok = run["ok"] and actual == expected
        if run["timed_out"]:
            feedback = "انتهى وقت التنفيذ قبل أن ينتهي الكود. تأكد من عدم وجود حلقة لا نهائية."
        elif not run["ok"]:
            feedback = "حدث خطأ أثناء التنفيذ. اقرأ رسالة الخطأ وحاول مرة أخرى."
        elif ok:
            feedback = "المخرجات مطابقة تمامًا. عمل رائع!"
        else:
            feedback = "المخرجات لا تطابق المطلوب بعد."
        return _result(ok, points, feedback, {"expected": expected, "actual": actual, "run": run})

    # free: تمرين تأملي يُصحح ذاتيًا
    text = str(answer.get("text", "")).strip()
    ok = len(text) >= 20
    return _result(ok, points, "سجّلنا إجابتك. قارنها بالحل النموذجي." if ok else "اكتب إجابة أطول قليلًا (20 حرفًا على الأقل).")


def _result(ok: bool, points: int, feedback: str, detail: dict | None = None) -> dict:
    return {"is_correct": ok, "score": points if ok else 0, "feedback": feedback, "detail": detail or {}}


def loads(value: str, default):
    try:
        return json.loads(value) if value else default
    except json.JSONDecodeError:
        return default

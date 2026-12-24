"""تنفيذ كود المتعلم داخل عملية فرعية معزولة بحدود زمنية وحد للذاكرة."""
from __future__ import annotations

import resource
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from .config import CODE_MEMORY_MB, CODE_OUTPUT_LIMIT, CODE_TIMEOUT_SECONDS


def _limits() -> None:  # pragma: no cover - يعمل داخل العملية الفرعية فقط
    limit = CODE_MEMORY_MB * 1024 * 1024
    resource.setrlimit(resource.RLIMIT_AS, (limit, limit))
    resource.setrlimit(resource.RLIMIT_CPU, (int(CODE_TIMEOUT_SECONDS) + 1, int(CODE_TIMEOUT_SECONDS) + 2))
    resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))


def run_code(code: str, stdin: str = "") -> dict:
    """يشغّل كود بايثون ويعيد المخرجات والأخطاء. لا يستدعي الشبكة أو أدوات النظام."""
    started = time.perf_counter()
    with tempfile.TemporaryDirectory(prefix="pylab-") as tmp:
        env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "PYTHONIOENCODING": "utf-8", "LANG": "C.UTF-8"}
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-q", "-"],
                input=code,
                text=True,
                capture_output=True,
                timeout=CODE_TIMEOUT_SECONDS,
                cwd=tmp,
                env=env,
                preexec_fn=_limits,
            )
            stdout, stderr, timed_out, code_rc = proc.stdout, proc.stderr, False, proc.returncode
        except subprocess.TimeoutExpired as exc:
            stdout = (exc.stdout or "") if isinstance(exc.stdout, str) else ""
            stderr = "تجاوز الكود الزمن المسموح ({:.0f} ثانية).".format(CODE_TIMEOUT_SECONDS)
            timed_out, code_rc = True, 124
        except OSError as exc:  # pragma: no cover
            stdout, stderr, timed_out, code_rc = "", f"تعذّر تشغيل الكود: {exc}", False, 1

    duration = int((time.perf_counter() - started) * 1000)
    return {
        "ok": code_rc == 0 and not timed_out,
        "stdout": stdout[:CODE_OUTPUT_LIMIT],
        "stderr": stderr[:CODE_OUTPUT_LIMIT],
        "timed_out": timed_out,
        "exit_code": code_rc,
        "duration_ms": duration,
        "truncated": len(stdout) > CODE_OUTPUT_LIMIT,
    }


def run_file(path: str | Path, stdin: str = "") -> dict:
    return run_code(Path(path).read_text(encoding="utf-8"), stdin)

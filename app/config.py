"""إعدادات التطبيق. كل شيء يعمل محليًا بدون أي خدمة خارجية."""
from __future__ import annotations

import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("PYLAB_DATA_DIR", BASE_DIR / "data"))
WEB_DIR = BASE_DIR / "web"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = Path(os.environ.get("PYLAB_DB", DATA_DIR / "pylab.db"))
SEED_ON_START = os.environ.get("PYLAB_SEED", "1") not in {"0", "false", "no"}

# مفتاح توقيع الجلسات: يُقرأ من البيئة، وإلا يُنشأ محليًا مرة واحدة ويُحفظ في data/
def _secret() -> str:
    env = os.environ.get("PYLAB_SECRET")
    if env:
        return env
    key_file = DATA_DIR / "secret.key"
    if key_file.exists():
        return key_file.read_text(encoding="utf-8").strip()
    value = secrets.token_hex(32)
    key_file.write_text(value, encoding="utf-8")
    os.chmod(key_file, 0o600)
    return value


SECRET_KEY = _secret()
TOKEN_TTL_HOURS = int(os.environ.get("PYLAB_TOKEN_TTL_HOURS", "720"))

# تشغيل أكواد المتعلمين: مُفعّل افتراضيًا لأن التطبيق محلي (كود المتعلم على جهازه).
# عيّنه على 0 عند النشر العام إن لم تكن تريد تنفيذ كود من الإنترنت.
ALLOW_CODE_EXEC = os.environ.get("PYLAB_ALLOW_CODE_EXEC", "1") not in {"0", "false", "no"}
CODE_TIMEOUT_SECONDS = float(os.environ.get("PYLAB_CODE_TIMEOUT", "5"))
CODE_MEMORY_MB = int(os.environ.get("PYLAB_CODE_MEMORY_MB", "256"))
CODE_OUTPUT_LIMIT = 20_000

APP_NAME = "مِحْراب بايثون"
APP_TAGLINE = "مسار عربي متكامل لتعلّم بايثون من الصفر إلى الاحتراف"

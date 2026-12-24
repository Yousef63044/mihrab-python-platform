# مِحراب بايثون — منصة تعلّم بايثون بالعربية

منصة تعلّم كاملة (واجهة + واجهة برمجية + قاعدة بيانات) تأخذ المتعلم من أول `print` إلى واجهة برمجية تعمل مع قاعدة بيانات. عربية بالكامل، من اليمين إلى اليسار، مصمّمة للموبايل أولًا، وتعمل محليًا دون أي خدمة مدفوعة أو حساب خارجي.

**المنهج:** ٨ وحدات · ٢٤ درسًا · ٥٨ تمرينًا · من المبتدئ إلى المتقدم.

---

## ما يميّزه

| | |
|---|---|
| **تمارين تُصحَّح فعلًا** | اختيار من متعدد، إكمال فراغ، وتمارين كود يُنفَّذ فيها كود المتعلم على الخادم وتُقارَن مخرجاته بالمطلوب، مع رسالة الخطأ الحقيقية عند الفشل. |
| **تقدّم محفوظ** | كل إجابة وكل درس مكتمل يُسجَّل في SQLite: حالة الدرس، النسبة، نقاط الخبرة، وسلسلة الأيام. أغلق المتصفح وعُد لتجد مكانك. |
| **ملعب أكواد** | صفحة تجربة حرة: اكتب أي بايثون وشغّله (مهلة ٥ ثوانٍ، حد ذاكرة ٢٥٦ م.ب) واقرأ المخرجات أو الخطأ. |
| **حساب محلي فقط** | اسم وكلمة مرور، بلا بريد ولا OAuth ولا خدمة خارجية. كلمات المرور مُجزَّأة بـ PBKDF2-SHA256، والجلسات موقّعة بـ HMAC. |
| **واجهة عربية RTL** | خط Cairo مُستضاف محليًا (لا اتصال بـ Google Fonts وقت التشغيل)، وضع ليلي ونهاري، وتصميم يبدأ من شاشة ٣٩٠ بكسل. |

---

## التشغيل في ثلاث خطوات

```bash
cd python-platform
python -m venv .venv && source .venv/bin/activate   # ويندوز: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

افتح <http://127.0.0.1:8000>. تُنشأ قاعدة البيانات وتُحمَّل بيانات المنهج تلقائيًا في أول تشغيل.

**حساب تجريبي جاهز:** الاسم `زائر` · كلمة المرور `python1234` (أو زر «دخول بحساب زائر» في صفحة الدخول).

**المتطلبات:** Python 3.10+ فقط. لا Node ولا خطوة بناء للواجهة.

### متغيرات البيئة (كلها اختيارية)

| المتغير | الافتراضي | الوظيفة |
|---|---|---|
| `PYLAB_DB` | `data/pylab.db` | مسار ملف SQLite |
| `PYLAB_DATA_DIR` | `data/` | مجلد البيانات ومفتاح التوقيع |
| `PYLAB_SECRET` | يُولَّد ويُحفظ في `data/secret.key` | مفتاح توقيع الجلسات |
| `PYLAB_SEED` | `1` | تحميل المنهج تلقائيًا عند أول تشغيل |
| `PYLAB_ALLOW_CODE_EXEC` | `1` | تشغيل أكواد المتعلمين. اجعله `0` عند النشر العام بلا عزل |
| `PYLAB_CODE_TIMEOUT` | `5` | مهلة تنفيذ الكود بالثواني |
| `PYLAB_TOKEN_TTL_HOURS` | `720` | صلاحية الجلسة |

---

## هيكل المشروع

```
python-platform/
├── app/
│   ├── main.py            # إنشاء التطبيق، تحميل البيانات، تقديم الواجهة
│   ├── config.py          # الإعدادات ومتغيرات البيئة
│   ├── db.py              # مخطط SQLite ودوال الاستعلام
│   ├── security.py        # تجزئة كلمات المرور وتوقيع الجلسات
│   ├── deps.py            # اعتماديات FastAPI (المتعلم الحالي)
│   ├── grading.py         # قواعد تصحيح التمارين
│   ├── runner.py          # تنفيذ الكود في عملية فرعية معزولة
│   ├── progress.py        # نقاط الخبرة، السلسلة، ملخص التقدّم
│   ├── routers/
│   │   ├── auth.py        # التسجيل والدخول
│   │   ├── content.py     # المسار، الدروس، التمارين، التصحيح
│   │   └── progress.py    # التقدّم والملعب والصحة
│   └── seed/              # المنهج كاملًا + الحساب التجريبي
├── web/                   # الواجهة: HTML + CSS + JS بلا خطوة بناء
│   ├── index.html
│   └── assets/            # styles, views, lesson, api, highlight, fonts
├── tests/test_api.py      # ١٢ اختبارًا للواجهة البرمجية
├── requirements.txt
├── Dockerfile · docker-compose.yml · .dockerignore
└── README.md
```

---

## مخطط قاعدة البيانات

SQLite، والمخطط كاملًا في `app/db.py`. كل العلاقات `ON DELETE CASCADE`.

### `learners` — المتعلمون
| العمود | النوع | ملاحظات |
|---|---|---|
| `id` | INTEGER PK | |
| `name` | TEXT UNIQUE | الاسم المستخدم للدخول |
| `password_hash` | TEXT | `pbkdf2_sha256$iterations$salt$hash` |
| `avatar` | TEXT | رمز تعبيري |
| `goal` | TEXT | هدف المتعلم (اختياري) |
| `created_at` | TEXT | `datetime('now')` |

### `courses` — المسارات
`id` · `slug` UNIQUE · `title` · `subtitle` · `description` · `level` · `icon` · `order_index`

### `modules` — الوحدات
`id` · `course_id` → courses · `slug` · `title` · `subtitle` · `description` · `level` · `icon` · `order_index` · UNIQUE(`course_id`,`slug`)

### `lessons` — الدروس
`id` · `module_id` → modules · `slug` · `title` · `summary` · `minutes` · `order_index` · `content` (JSON) · `objectives` (JSON) · UNIQUE(`module_id`,`slug`)

### `exercises` — التمارين
| العمود | النوع | ملاحظات |
|---|---|---|
| `id` | INTEGER PK | |
| `lesson_id` | → lessons | |
| `kind` | TEXT | `mcq` \| `fill` \| `output` \| `free` |
| `prompt` | TEXT | نص السؤال |
| `hint` · `explanation` | TEXT | تلميح وشرح يظهران بعد المحاولة |
| `points` | INTEGER | افتراضي ١٠ |
| `starter_code` · `solution` | TEXT | كود البداية والحل النموذجي |
| `options` | JSON | `["...","..."]` لتمارين الاختيار |
| `answer` | JSON | `{"index":2}` أو `{"accepted":["print"]}` أو `{"output":"..."}` |

### `lesson_progress` — حالة كل درس لكل متعلم
`id` · `learner_id` → learners · `lesson_id` → lessons · `status` (`in_progress` \| `completed`) · `score` (0–100) · `completed_at` · `updated_at` · UNIQUE(`learner_id`,`lesson_id`)

### `attempts` — كل محاولة إجابة
`id` · `learner_id` · `exercise_id` · `lesson_id` · `answer` (JSON) · `is_correct` (0/1) · `score` · `feedback` · `created_at`

### `activity` — نشاط يومي (لنقاط الخبرة والسلسلة)
`id` · `learner_id` · `day` (`YYYY-MM-DD`) · `xp` · UNIQUE(`learner_id`,`day`)

**فهارس:** `modules(course_id, order_index)` · `lessons(module_id, order_index)` · `exercises(lesson_id, order_index)` · `attempts(learner_id, created_at)` · `lesson_progress(learner_id)`.

### صيغة `content` في الدرس

مصفوفة كتل، كل كتلة أحد الأنواع:

```json
[
  {"type": "text",    "text": "فقرة شرح"},
  {"type": "heading", "text": "عنوان فرعي"},
  {"type": "code",    "code": "print(1)", "caption": "عنوان الكتلة"},
  {"type": "list",    "items": ["عنصر", "عنصر"]},
  {"type": "note",    "variant": "tip", "text": "ملاحظة"}
]
```

---

## مسارات الواجهة البرمجية

الأساس: `http://127.0.0.1:8000`. التوثيق التفاعلي على `/docs`.

| الطريقة | المسار | التوثيق | الوصف |
|---|---|---|---|
| `GET` | `/api/health` | عام | حالة الخادم وهل تشغيل الكود مفعّل |
| `POST` | `/api/auth/signup` | عام | `{name, password, goal?}` → `{token, learner}` |
| `POST` | `/api/auth/login` | عام | `{name, password}` → `{token, learner}` |
| `GET` | `/api/auth/me` | Bearer | بيانات المتعلم الحالي |
| `GET` | `/api/courses` | اختياري | كل المسارات مع عدّادات التقدّم |
| `GET` | `/api/courses/{slug}` | اختياري | المسار كاملًا: الوحدات والدروس وحالة كل درس |
| `GET` | `/api/lessons/{id}` | اختياري | الدرس + الكتل + التمارين + السابق/التالي (بلا حلول) |
| `POST` | `/api/exercises/{id}/answer` | Bearer | `{index}` أو `{text}` أو `{code}` → تصحيح فوري |
| `POST` | `/api/lessons/{id}/complete` | Bearer | إكمال الدرس (+١٥ نقطة) |
| `GET` | `/api/progress/summary` | Bearer | نقاط الخبرة، السلسلة، المستوى، تقدّم الوحدات، آخر النشاطات |
| `GET` | `/api/progress/next` | Bearer | معرّف الدرس التالي غير المكتمل |
| `POST` | `/api/playground/run` | اختياري | `{code, stdin?}` → `{ok, stdout, stderr, duration_ms}` |

**التوثيق** عبر ترويسة `Authorization: Bearer <token>`. التوكن موقّع بـ HMAC-SHA256 ويحتوي معرّف المتعلم ووقت الانتهاء.

### قواعد التصحيح (`app/grading.py`)

| النوع | القاعدة |
|---|---|
| `mcq` | مطابقة الفهرس المختار بالإجابة الصحيحة |
| `fill` | تطبيع النص (تشكيل، همزات، مسافات، أرقام هندية، حالة الأحرف) ثم مطابقة قائمة الإجابات المقبولة |
| `output` | تنفيذ كود المتعلم في عملية فرعية، ثم مقارنة `stdout` بعد تجاهل المسافات في نهاية الأسطر |
| `free` | إجابة تأملية تُقبل عند ٢٠ حرفًا فأكثر، ويُعرض الحل النموذجي للمقارنة |

النقاط تُمنح مرة واحدة لكل تمرين (`first_solve`)، والمحاولات كلها محفوظة في `attempts`.

---

## الأمان والحدود

- **تشغيل الكود** في عملية فرعية معزولة (`python -I`)، بمهلة زمنية، وحد للذاكرة (`RLIMIT_AS`)، وحد للعمليات، ومجلد مؤقت يُحذف بعد كل تشغيل، ومخرجات محدودة بـ ٢٠ ألف حرف. هذا مناسب لتشغيل محلي على جهاز المتعلم، **وليس** بديلًا عن عزل حقيقي (حاوية بلا شبكة) عند فتح الموقع للعامة. اجعل `PYLAB_ALLOW_CODE_EXEC=0` إن نشرته للعامة بلا عزل.
- **كلمات المرور** لا تُخزَّن نصًا: PBKDF2-SHA256 بـ ٢١٠ ألف تكرار وملح عشوائي لكل مستخدم.
- **الاستعلامات** كلها مُعاملة (`?`) فلا يوجد تجميع نصوص، وهو ما يمنع SQL Injection.
- **لا تتبعات ولا تحليلات ولا طلبات خارجية** وقت التشغيل: الخطوط والأصول كلها محلية.

---

## الاختبارات

```bash
pytest -q
```

١٢ اختبارًا تغطي: تحميل المنهج، إخفاء الحلول عن غير المحلولين، رفض الإجابة بلا تسجيل دخول، دورة التسجيل والدخول، تصحيح الاختيار والفراغ والكود، منع تكرار النقاط، إكمال الدرس، ملخص التقدّم، الملعب (نجاح/خطأ/حلقة لا نهائية)، وتقديم الواجهة.

---

## النشر

المشروع **محلي أولًا**: كل شيء يعمل على جهازك بلا حساب. النشر على استضافة عامة يحتاج حسابًا باسمك، ولم نُنشئ أي حساب نيابةً عنك.

### الخيار ١ — Docker (أي خادم تملكه)

```bash
docker build -t mihrab-python .
docker run -p 8000:8000 -v "$PWD/data:/app/data" -e PYLAB_SECRET="$(openssl rand -hex 32)" mihrab-python
```

أو `docker compose up --build`.

### الخيار ٢ — Render / Railway / Fly.io

1. ارفع المستودع إلى GitHub (حسابك).
2. أنشئ خدمة Web جديدة واختر المستودع.
3. أمر التشغيل: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
4. أضف قرصًا دائمًا (Persistent Disk) على `/app/data` كي لا تُمحى قاعدة SQLite مع كل نشر، واضبط `PYLAB_SECRET`.
5. للاستضافة العامة: `PYLAB_ALLOW_CODE_EXEC=0` إلا إذا كنت تستخدم حاوية معزولة بلا شبكة.

> ملاحظة صريحة: SQLite رائعة هنا لأن المتعلم واحد والبيانات صغيرة. لو صار المنصة لعدة مستخدمين متزامنين، انتقل إلى Postgres (الاستعلامات كلها قياسية، والتغيير يمسّ `app/db.py` فقط).

---

## البيانات المزروعة

- مسار واحد: «بايثون من الصفر إلى الاحتراف» (`python-arabic`).
- ٨ وحدات: البداية، التحكم في المسار، الدوال، هياكل البيانات، الأخطاء والملفات، الكائنية، بايثون للويب، الاحتراف والمشاريع.
- ٢٤ درسًا و٥٨ تمرينًا (٢٤ كود، ٢٢ اختيار، ٧ فراغ، ٥ تأملي).
- حساب تجريبي: `زائر` / `python1234`.

لإعادة التحميل من الصفر: `rm data/pylab.db && uvicorn app.main:app`.

---

## خارطة طريق

- [ ] مسار ثانٍ: تحليل البيانات بـ pandas.
- [ ] محرّر أكواد بتلوين مباشر داخل التمرين (CodeMirror محلي).
- [ ] تصدير شهادة PDF عند إكمال المسار.
- [ ] تشغيل الكود في حاوية منفصلة بلا شبكة لفتحه للعامة.
- [ ] لوحة للمعلّم: نتائج المتعلمين وأكثر التمارين تعثّرًا.

---

## English summary

**Mihrab Python** is a full-stack Arabic (RTL, mobile-first) learning platform for Python, built for a web-development student preparing a Türkiye Bursları application. It ships a 24-lesson, 58-exercise curriculum from beginner to advanced, a FastAPI JSON API, and a SQLite database with persistent progress (lesson status, attempts, XP, daily streak). Exercises are graded server-side, including code exercises whose output is executed in a sandboxed subprocess and compared with the expected result. The frontend is dependency-free HTML/CSS/JS with self-hosted Arabic fonts, light/dark themes, and a free code playground. Everything runs locally with `pip install -r requirements.txt && uvicorn app.main:app --reload`; no third-party services, no accounts, no build step. Deployment steps (Docker, Render) are documented above; hosting requires an account in the owner's name.

---

## الترخيص

MIT — استخدمه وطوّره كما تشاء.

// صفحات: الرئيسية، المسار، لوحة التقدم، الدخول
import { api, state, login, signup, logout, DEMO } from './api.js';
import { codeBlock, escapeHtml, toast, fmtDate } from './highlight.js';

export const COURSE_SLUG = 'python-arabic';

export function loading(text = 'جارٍ التحميل…') {
  return `<div class="page"><div class="wrap"><div class="empty-state"><div class="big">⏳</div><p>${text}</p></div></div></div>`;
}

function ring(pct) {
  return `<div class="ring" style="--p:${pct}"><b>${pct}%</b></div>`;
}

function moduleCard(mod, index) {
  const n = String(index + 1).padStart(2, '0');
  return `<a class="module-card" href="#/lesson/${mod.lessons[0]?.id ?? ''}">
    <div class="module-top">
      <div class="module-icon">${mod.icon}</div>
      <div>
        <h3>${escapeHtml(mod.title)}</h3>
        <div class="sub">${n} · ${escapeHtml(mod.subtitle)}</div>
      </div>
    </div>
    <p class="desc">${escapeHtml(mod.description)}</p>
    <div class="module-foot">
      <span class="chip">${mod.lessons_count} دروس</span>
      <span class="chip ${mod.level === 'متقدم' ? 'gold' : 'brand'}">${escapeHtml(mod.level)}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${mod.progress_percent}%"></div></div>
      <span class="pct">${mod.progress_percent}%</span>
    </div>
  </a>`;
}

export async function renderHome(root) {
  root.innerHTML = loading();
  let course = null;
  try {
    const { courses } = await api('/api/courses', { auth: false });
    const found = courses.find((c) => c.slug === COURSE_SLUG) || courses[0];
    if (found) course = (await api(`/api/courses/${found.slug}`, { auth: false })).course;
  } catch { /* يظهر المحتوى الثابت */ }

  const logged = Boolean(state.learner);
  const nextId = logged ? await api('/api/progress/next').then((d) => d.lesson_id).catch(() => null) : null;
  const firstLesson = course?.modules?.[0]?.lessons?.[0]?.id ?? null;
  const startHref = `#/lesson/${nextId || firstLesson || ''}`;
  const startLabel = logged && nextId ? 'تابع من حيث توقفت' : 'ابدأ الدرس الأول';
  const progress = course ? course.progress_percent : 0;

  root.innerHTML = `
  <div class="hero">
    <div class="wrap hero-grid">
      <div>
        <span class="eyebrow"><span class="dot"></span> مسار عربي كامل · بايثون ٣</span>
        <h1>تعلّم <em>بايثون</em> كما تُكتب فعلًا، من أول سطر إلى واجهة برمجية.</h1>
        <p class="lede">ثماني وحدات مرتّبة، أربعة وعشرون درسًا بأمثلة تعمل، وثمانية وخمسون تمرينًا يُصحَّح فورًا: اختيار، إكمال فراغ، وكود حقيقي يُنفَّذ ويُقارن. تقدّمك محفوظ على جهازك.</p>
        <div class="hero-cta">
          <a class="btn" href="${startHref}">${startLabel} ←</a>
          <a class="btn btn-ghost" href="#/course">استعرض المسار</a>
        </div>
        <div class="hero-meta">
          <div><b>${course?.modules?.length ?? 8}</b> وحدات</div>
          <div><b>${course?.lessons_count ?? 24}</b> درسًا</div>
          <div><b>58</b> تمرينًا</div>
          <div><b>${progress}%</b> إنجازك</div>
        </div>
      </div>
      <div class="code-card">
        <div class="bar"><i></i><i></i><i></i><span>lesson_01.py</span></div>
        <pre dir="ltr"><code>${codeBlockInner('student = {"name": "يوسف", "track": "ويب"}\nfor key, value in student.items():\n    print(f"{key}: {value}")')}</code></pre>
        <div class="out">name: يوسف<br />track: ويب</div>
      </div>
    </div>
  </div>

  <section class="block">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">الخريطة</span>
          <h2>ثماني وحدات، كل واحدة تبني على ما قبلها</h2>
          <p>من الطباعة إلى الأصناف إلى قاعدة البيانات، ثم مشروع تنشره.</p>
        </div>
        <a class="btn btn-ghost btn-sm" href="#/course">التفاصيل الكاملة</a>
      </div>
      <div class="module-grid">
        ${(course?.modules ?? []).map(moduleCard).join('') || '<p>تعذّر تحميل المسار الآن.</p>'}
      </div>
    </div>
  </section>

  <section class="block">
    <div class="wrap">
      <div class="section-head"><div><span class="kicker">لماذا هنا</span><h2>ثلاثة أشياء تجعله مسارًا لا مجموعة فيديوهات</h2></div></div>
      <div class="feature-grid">
        <div class="feature"><div class="ico">⚡</div><h3>تصحيح فوري</h3><p>تكتب الكود في المتصفح، ويُنفَّذ على الخادم المحلي ويُقارن بالمخرجات المطلوبة خلال ثانية. مع رسالة خطأ حقيقية إن فشل.</p></div>
        <div class="feature"><div class="ico">📈</div><h3>تقدّم محفوظ</h3><p>كل إجابة وكل درس مكتمل يُسجَّل في قاعدة بيانات SQLite مع نقاط خبرة وسلسلة أيام. أغلق المتصفح وعُد لتجد مكانك.</p></div>
        <div class="feature"><div class="ico">🧪</div><h3>ملعب أكواد</h3><p>صفحة تجربة حرة: جرّب أي فكرة، شغّل الكود، اقرأ الأخطاء. لا شيء يُحفظ إلا إن أردت.</p></div>
      </div>
    </div>
  </section>

  <section class="block">
    <div class="wrap">
      <div class="cta-band">
        <div>
          <h3>${logged ? `أهلًا ${escapeHtml(state.learner.name)}، جاهز للجلسة القادمة؟` : 'أنشئ حسابك المحلي في ثانيتين'}</h3>
          <p>${logged ? 'تقدّمك محفوظ. أكمل الدرس التالي وواصل السلسلة.' : 'اسم وكلمة مرور فقط، بلا بريد ولا خدمة خارجية. البيانات تبقى في قاعدة بياناتك.'}</p>
        </div>
        <a class="btn" href="${logged ? '#/dashboard' : '#/login'}">${logged ? 'افتح لوحتي' : 'إنشاء حساب'}</a>
      </div>
    </div>
  </section>`;
}

function codeBlockInner(code) {
  // نفس مُلوّن الكود لكن بدون إطار مزدوج
  return code
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/(#.*)$/gm, '<span class="tok-com">$1</span>')
    .replace(/("[^"]*")/g, '<span class="tok-str">$1</span>')
    .replace(/\b(student|print|items|key|value)\b/g, '<span class="tok-bi">$1</span>')
    .replace(/\b(for|in)\b/g, '<span class="tok-kw">$1</span>');
}

export async function renderCourse(root) {
  root.innerHTML = loading('جارٍ تحميل المسار…');
  let course;
  try {
    course = (await api(`/api/courses/${COURSE_SLUG}`)).course;
  } catch (error) {
    root.innerHTML = `<div class="page"><div class="wrap"><div class="empty-state"><div class="big">🧭</div><h2>لم نجد المسار</h2><p>${escapeHtml(error.message)}</p></div></div></div>`;
    return;
  }
  const lessons = course.modules.flatMap((m) => m.lessons);
  root.innerHTML = `
  <div class="page">
    <div class="wrap">
      <div class="crumbs"><a href="#/">الرئيسية</a><span class="sep">/</span><span>المسار</span></div>
      <div class="lesson-head">
        <div class="meta-row" style="margin-bottom:10px">
          <span class="chip brand">${escapeHtml(course.level)}</span>
          <span class="chip">${course.modules.length} وحدات</span>
          <span class="chip">${course.lessons_count} درسًا</span>
          <span class="chip">${lessons.reduce((n, l) => n + l.exercise_count, 0)} تمرينًا</span>
        </div>
        <h1>${escapeHtml(course.title)}</h1>
        <p class="summary">${escapeHtml(course.description)}</p>
        <div class="ring-wrap">
          ${ring(course.progress_percent)}
          <div>
            <div style="font-size:13.5px;font-weight:800">${course.completed_count} من ${course.lessons_count} درسًا مكتمل</div>
            <div style="font-size:12.5px;color:var(--dim)">التقدّم يُحفظ تلقائيًا مع كل تمرين وكل درس.</div>
          </div>
        </div>
      </div>
      ${course.modules.map((mod, i) => `
        <div class="panel" style="margin-bottom:14px">
          <div class="module-top" style="margin-bottom:12px">
            <div class="module-icon">${mod.icon}</div>
            <div style="flex:1">
              <h3 style="margin:0;font-size:16.5px">${String(i + 1).padStart(2, '0')} · ${escapeHtml(mod.title)}</h3>
              <div class="sub" style="font-size:12.5px;color:var(--dim)">${escapeHtml(mod.subtitle)}</div>
            </div>
            <span class="chip ${mod.level === 'متقدم' ? 'gold' : 'brand'}">${escapeHtml(mod.level)}</span>
            <span class="pct">${mod.progress_percent}%</span>
          </div>
          <ul class="lesson-list">
            ${mod.lessons.map((l) => `<li><a href="#/lesson/${l.id}" class="${l.status === 'completed' ? 'done' : ''}">
              <span class="st ${l.status === 'completed' ? 'done' : ''}"></span>
              <span style="flex:1">${escapeHtml(l.title)}</span>
              <span style="font-size:11.5px;color:var(--dim)">${l.minutes} د · ${l.exercise_count} تمارين</span>
            </a></li>`).join('')}
          </ul>
        </div>`).join('')}
    </div>
  </div>`;
}

export async function renderDashboard(root) {
  if (!state.learner) {
    root.innerHTML = `<div class="page"><div class="wrap"><div class="empty-state">
      <div class="big">🔐</div><h2>لوحتك تحتاج تسجيل دخول</h2>
      <p>سجّل باسمك المحلي لتحفظ التقدّم والسلسلة ونقاط الخبرة.</p>
      <a class="btn" href="#/login">دخول أو إنشاء حساب</a></div></div></div>`;
    return;
  }
  root.innerHTML = loading('جارٍ حساب تقدّمك…');
  const s = await api('/api/progress/summary');
  const nextHref = s.next_lesson_id ? `#/lesson/${s.next_lesson_id}` : '#/course';
  root.innerHTML = `
  <div class="page">
    <div class="wrap">
      <div class="crumbs"><a href="#/">الرئيسية</a><span class="sep">/</span><span>لوحتي</span></div>
      <div class="section-head" style="margin-bottom:16px">
        <div>
          <span class="kicker">تقدّمك</span>
          <h1 style="font-size:clamp(22px,3.4vw,30px);margin:0">أهلًا ${escapeHtml(state.learner.name)} 👋</h1>
          <p style="margin:6px 0 0">${s.lessons_completed} من ${s.lessons_total} درسًا · ${s.exercises_solved} من ${s.exercises_total} تمرينًا · المستوى ${s.level}</p>
        </div>
        <a class="btn" href="${nextHref}">${s.next_lesson_id ? 'الدرس التالي ←' : 'راجع المسار'}</a>
      </div>

      <div class="dash-grid">
        <div class="stat hi"><div class="k">نقاط الخبرة</div><div class="v">${s.xp} <small>XP</small></div></div>
        <div class="stat"><div class="k">السلسلة اليومية</div><div class="v">${s.streak} <small>يوم</small></div></div>
        <div class="stat"><div class="k">الدروس المكتملة</div><div class="v">${s.lessons_completed}<small>/${s.lessons_total}</small></div></div>
        <div class="stat"><div class="k">إجابات صحيحة</div><div class="v">${s.exercises_solved}<small>/${s.exercises_total}</small></div></div>
      </div>

      <div class="dash-cols">
        <div class="panel">
          <h2>التقدّم في الوحدات</h2>
          ${s.modules.map((m) => `
            <div class="mod-row">
              <div class="ic">${m.icon}</div>
              <div style="flex:1">
                <div class="nm">${escapeHtml(m.title)}</div>
                <div class="bar-track"><div class="bar-fill" style="width:${m.progress_percent}%"></div></div>
              </div>
              <span class="pct">${m.completed_count}/${m.lessons_count}</span>
            </div>`).join('')}
        </div>
        <div class="panel">
          <h2>آخر النشاطات</h2>
          ${s.recent.length ? `<ul class="act-list">${s.recent.map((r) => `<li>
            <span class="${r.is_correct ? 'ok' : 'no'}">${r.is_correct ? '✔' : '✕'}</span>
            <span style="flex:1">${escapeHtml(r.lesson_title)}</span>
            <span style="font-size:11.5px;color:var(--dim)">${fmtDate(r.created_at)}</span>
          </li>`).join('')}</ul>` : '<p style="font-size:13.5px">لا نشاط بعد. ابدأ بدرس واحد وستظهر هنا.</p>'}
          <div style="margin-top:14px;border-top:1px dashed var(--line);padding-top:12px">
            <button class="btn-link" id="logoutBtn">تسجيل الخروج</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
  root.querySelector('#logoutBtn')?.addEventListener('click', () => {
    logout();
    toast('تم تسجيل الخروج.');
    location.hash = '#/';
  });
}

export function renderLogin(root) {
  let mode = 'login';
  root.innerHTML = `
  <div class="page"><div class="wrap auth-wrap">
    <div class="auth-card">
      <h1 id="authTitle">تسجيل الدخول</h1>
      <p class="sub" id="authSub">حساب محلي على هذا الجهاز فقط، بلا بريد ولا خدمة خارجية.</p>
      <div class="tabs">
        <button type="button" class="active" data-mode="login">دخول</button>
        <button type="button" data-mode="signup">حساب جديد</button>
      </div>
      <form id="authForm" autocomplete="on">
        <div class="field"><label for="name">الاسم</label><input id="name" name="name" required minlength="2" maxlength="40" placeholder="اسمك أو لقبك" /></div>
        <div class="field"><label for="password">كلمة المرور</label><input id="password" name="password" type="password" required minlength="6" placeholder="٦ أحرف على الأقل" /></div>
        <div class="field" id="goalField" style="display:none"><label for="goal">هدفك (اختياري)</label><input id="goal" name="goal" maxlength="200" placeholder="مثال: طالب ويب يستعد لمنحة تركية" /></div>
        <div class="form-err" id="authErr"></div>
        <button class="btn btn-block" id="authSubmit" type="submit">دخول</button>
      </form>
      <div class="auth-alt">لتجربة سريعة: <button type="button" id="demoBtn">دخول بحساب «زائر»</button></div>
    </div>
  </div></div>`;

  const form = root.querySelector('#authForm');
  const err = root.querySelector('#authErr');
  const submit = root.querySelector('#authSubmit');
  const title = root.querySelector('#authTitle');
  const goalField = root.querySelector('#goalField');

  root.querySelectorAll('.tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      root.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b === btn));
      title.textContent = mode === 'login' ? 'تسجيل الدخول' : 'حساب جديد';
      submit.textContent = mode === 'login' ? 'دخول' : 'إنشاء الحساب';
      goalField.style.display = mode === 'signup' ? 'block' : 'none';
      err.textContent = '';
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    err.textContent = '';
    submit.disabled = true;
    submit.textContent = 'لحظة…';
    try {
      const name = root.querySelector('#name').value.trim();
      const password = root.querySelector('#password').value;
      const goal = root.querySelector('#goal').value.trim();
      if (mode === 'login') await login(name, password);
      else await signup(name, password, goal || null);
      toast(`أهلًا ${state.learner.name}!`, 'ok');
      location.hash = '#/dashboard';
    } catch (error) {
      err.textContent = error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = mode === 'login' ? 'دخول' : 'إنشاء الحساب';
    }
  });

  root.querySelector('#demoBtn').addEventListener('click', async () => {
    try {
      await login(DEMO.name, DEMO.password);
      toast('دخلت بحساب «زائر» التجريبي.', 'ok');
      location.hash = '#/dashboard';
    } catch (error) {
      toast(error.message, 'err');
    }
  });
}

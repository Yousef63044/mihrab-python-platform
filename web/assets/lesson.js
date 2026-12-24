// صفحة الدرس والتمارين التفاعلية + ملعب الأكواد
import { api, state } from './api.js';
import { codeBlock, escapeHtml, richText, toast } from './highlight.js';

const KIND_LABEL = {
  mcq: 'اختيار من متعدد',
  fill: 'إكمال فراغ',
  output: 'اكتب الكود',
  free: 'تمرين تأملي',
};

function renderBlock(block) {
  switch (block.type) {
    case 'heading':
      return `<h3>${escapeHtml(block.text)}</h3>`;
    case 'code':
      return codeBlock(block.code, { caption: block.caption || '' });
    case 'list':
      return `<ul>${block.items.map((i) => `<li>${richText(i)}</li>`).join('')}</ul>`;
    case 'note': {
      const icon = block.variant === 'warn' ? '⚠️' : '💡';
      return `<div class="note ${block.variant === 'warn' ? 'warn' : 'tip'}"><span class="ni">${icon}</span><div>${escapeHtml(block.text)}</div></div>`;
    }
    default:
      return `<p>${escapeHtml(block.text)}</p>`;
  }
}

function formatPrompt(text) {
  return String(text)
    .split('\n')
    .map((line) => `<span class="ln" dir="auto">${richText(line) || '&nbsp;'}</span>`)
    .join('');
}

function exerciseCard(ex, index, solvedIds) {
  const solved = solvedIds.has(ex.id);
  const body = (() => {
    if (ex.kind === 'mcq') {
      return `<div class="ex-options">${ex.options
        .map((opt, i) => `<button class="opt" type="button" data-opt="${i}"><span class="key">${String.fromCharCode(65 + i)}</span><span class="txt" dir="auto">${richText(opt)}</span></button>`)
        .join('')}</div>`;
    }
    if (ex.kind === 'fill') {
      return `<input class="ex-input" type="text" placeholder="اكتب الإجابة هنا…" data-input />`;
    }
    if (ex.kind === 'output') {
      return `<textarea class="ex-area" spellcheck="false" data-code>${escapeHtml(ex.starter_code || '# اكتب كودك هنا\n')}</textarea>`;
    }
    return `<textarea class="ex-input" rows="4" placeholder="اكتب إجابتك بكلماتك…" data-input></textarea>`;
  })();

  return `<div class="ex ${solved ? 'solved' : ''}" data-ex="${ex.id}" data-kind="${ex.kind}">
    <div class="ex-head">
      <span class="ex-num">${solved ? '✓' : index + 1}</span>
      <span class="ex-kind">${KIND_LABEL[ex.kind] || 'تمرين'}</span>
      <span class="ex-pts">${ex.points} نقطة</span>
    </div>
    <div class="ex-prompt">${formatPrompt(ex.prompt)}</div>
    ${body}
    <div class="ex-actions">
      <button class="btn btn-sm" type="button" data-check>تحقّق من الإجابة</button>
      ${ex.kind === 'output' ? '<button class="btn btn-ghost btn-sm" type="button" data-run>شغّل الكود ▶</button>' : ''}
      ${ex.hint ? '<button class="btn-link" type="button" data-hint>تلميح</button>' : ''}
      <span style="font-size:12px;color:var(--dim)" data-status></span>
    </div>
    <div data-fb></div>
  </div>`;
}

function wireExercise(card, ex, onSolved) {
  const feedback = card.querySelector('[data-fb]');
  const status = card.querySelector('[data-status]');
  let selected = null;
  let attempts = 0;

  card.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      card.querySelectorAll('[data-opt]').forEach((b) => b.classList.remove('sel'));
      btn.classList.add('sel');
      selected = Number(btn.dataset.opt);
    });
  });

  card.querySelector('[data-hint]')?.addEventListener('click', () => {
    if (card.querySelector('.ex-hint')) return;
    const hint = document.createElement('div');
    hint.className = 'ex-hint';
    hint.innerHTML = `تلميح: ${richText(ex.hint)}`;
    card.querySelector('[data-fb]').before(hint);
  });

  card.querySelector('[data-run]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const code = card.querySelector('[data-code]').value;
    button.disabled = true;
    button.textContent = 'يعمل…';
    try {
      const run = await api('/api/playground/run', { method: 'POST', body: { code }, auth: false });
      feedback.innerHTML = `<div class="ex-feedback ${run.ok ? 'ok' : 'bad'}">
        <div class="fb-title">${run.ok ? '✔ نتيجة التشغيل' : '✕ خطأ في التشغيل'}</div>
        <pre>${escapeHtml((run.stdout || '') + (run.stderr ? (run.stdout ? '\n' : '') + run.stderr : '')) || '(لا مخرجات)'}</pre>
      </div>`;
    } catch (error) {
      feedback.innerHTML = `<div class="ex-feedback bad">${escapeHtml(error.message)}</div>`;
    } finally {
      button.disabled = false;
      button.textContent = 'شغّل الكود ▶';
    }
  });

  card.querySelector('[data-check]').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!state.learner) {
      toast('سجّل الدخول لحفظ إجابتك.', 'err');
      location.hash = '#/login';
      return;
    }
    const payload = {};
    if (ex.kind === 'mcq') {
      if (selected === null) { toast('اختر إجابة أولًا.'); return; }
      payload.index = selected;
    } else if (ex.kind === 'fill' || ex.kind === 'free') {
      payload.text = card.querySelector('[data-input]').value.trim();
      if (!payload.text) { toast('اكتب إجابتك أولًا.'); return; }
    } else {
      payload.code = card.querySelector('[data-code]').value;
    }
    button.disabled = true;
    button.textContent = 'يتحقق…';
    attempts += 1;
    try {
      const result = await api(`/api/exercises/${ex.id}/answer`, { method: 'POST', body: payload });
      const ok = result.is_correct;
      if (ok) {
        card.classList.add('solved');
        card.querySelector('.ex-num').textContent = '✓';
        card.querySelectorAll('[data-opt]').forEach((b) => { b.disabled = true; });
        if (ex.kind === 'mcq') {
          card.querySelectorAll('[data-opt]').forEach((b) => {
            if (Number(b.dataset.opt) === selected) b.classList.add('right');
          });
        }
        status.textContent = result.points_earned ? `+${result.points_earned} نقطة` : 'صحيحة';
        onSolved(ex.id);
        toast(result.points_earned ? `إجابة صحيحة، +${result.points_earned} نقطة` : 'إجابة صحيحة', 'ok');
      } else {
        if (ex.kind === 'mcq' && selected !== null) {
          card.querySelectorAll('[data-opt]').forEach((b) => { if (Number(b.dataset.opt) === selected) b.classList.add('wrong'); });
        }
        status.textContent = attempts >= 3 ? 'جرّب التلميح' : 'حاول مرة أخرى';
      }
      const detail = result.detail || {};
      feedback.innerHTML = `<div class="ex-feedback ${ok ? 'ok' : 'bad'}">
        <div class="fb-title">${ok ? '✔' : '✕'} ${richText(result.feedback)}</div>
        ${detail.actual !== undefined && !ok ? `<div style="font-size:12.5px;color:var(--muted)">مخرجاتك:</div><pre>${escapeHtml(detail.actual || '(فارغة)')}</pre>` : ''}
        ${detail.expected !== undefined && !ok ? `<div style="font-size:12.5px;color:var(--muted);margin-top:6px">المطلوب:</div><pre>${escapeHtml(detail.expected)}</pre>` : ''}
        ${ok && result.explanation ? `<div style="margin-top:8px;font-size:13.5px;color:var(--muted)">${richText(result.explanation)}</div>` : ''}
        ${ok && result.solution ? `<details class="ex-solution"><summary>عرض الحل النموذجي</summary>${codeBlock(result.solution)}</details>` : ''}
      </div>`;
    } catch (error) {
      if (error.status === 401) {
        toast('انتهت الجلسة، سجّل الدخول من جديد.', 'err');
        location.hash = '#/login';
      } else {
        feedback.innerHTML = `<div class="ex-feedback bad">${escapeHtml(error.message)}</div>`;
      }
    } finally {
      button.disabled = false;
      button.textContent = 'تحقّق من الإجابة';
    }
  });
}

export async function renderLesson(root, lessonId) {
  root.innerHTML = `<div class="page"><div class="wrap"><div class="empty-state"><div class="big">⏳</div><p>جارٍ تحميل الدرس…</p></div></div></div>`;
  let data;
  try {
    data = await api(`/api/lessons/${lessonId}`);
  } catch (error) {
    root.innerHTML = `<div class="page"><div class="wrap"><div class="empty-state"><div class="big">🧭</div><h2>الدرس غير موجود</h2><p>${escapeHtml(error.message)}</p><a class="btn" href="#/course">عُد إلى المسار</a></div></div></div>`;
    return;
  }
  const { lesson, module: mod, exercises, progress, prev_lesson_id, next_lesson_id } = data;
  const solvedIds = new Set(exercises.filter((e) => e.solved).map((e) => e.id));
  const total = exercises.length;

  // قائمة دروس الوحدة من المسار
  let siblings = [];
  try {
    const course = (await api('/api/courses/python-arabic', { auth: false })).course;
    siblings = course.modules.find((m) => m.id === mod.id)?.lessons ?? [];
  } catch { /* تجاهل */ }

  root.innerHTML = `
  <div class="page">
    <div class="wrap">
      <div class="crumbs">
        <a href="#/">الرئيسية</a><span class="sep">/</span>
        <a href="#/course">${escapeHtml(mod.title)}</a><span class="sep">/</span>
        <span>${escapeHtml(lesson.title)}</span>
      </div>
      <div class="lesson-layout">
        <div>
          <div class="lesson-head">
            <div class="meta-row" style="margin-bottom:10px">
              <span class="chip brand">${escapeHtml(mod.icon)} ${escapeHtml(mod.level)}</span>
              <span class="chip">${lesson.minutes} دقيقة</span>
              <span class="chip">${total} تمارين</span>
              ${progress.status === 'completed' ? '<span class="chip brand">✓ مكتمل</span>' : ''}
            </div>
            <h1>${escapeHtml(lesson.title)}</h1>
            <p class="summary">${escapeHtml(lesson.summary)}</p>
          </div>

          ${lesson.objectives.length ? `<div class="objectives"><h2>ستتعلّم في هذا الدرس</h2><ul>${lesson.objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join('')}</ul></div>` : ''}

          <div class="prose" id="lessonBody">${lesson.content.map(renderBlock).join('')}</div>

          <div class="exercise-section">
            <h2>التمارين <span class="count" id="exCount">0/${total}</span></h2>
            <p style="font-size:13.5px">أجب لتحصل على نقاط الخبرة. التصحيح يجري على الخادم، وكودك يُنفَّذ فعلًا.</p>
            ${exercises.map((ex, i) => exerciseCard(ex, i, solvedIds)).join('')}
          </div>

          <div class="lesson-nav">
            ${prev_lesson_id ? `<a class="btn btn-ghost btn-sm" href="#/lesson/${prev_lesson_id}">→ السابق</a>` : '<span></span>'}
            <span class="grow"></span>
            <span class="mini" id="navNote">${solvedIds.size}/${total} تمارين محلولة</span>
            <button class="btn btn-sm" id="completeBtn" type="button">${progress.status === 'completed' ? 'درس مكتمل ✓' : 'أكمل الدرس'}</button>
            ${next_lesson_id ? `<a class="btn btn-ghost btn-sm" href="#/lesson/${next_lesson_id}">التالي ←</a>` : '<a class="btn btn-ghost btn-sm" href="#/course">المسار ←</a>'}
          </div>
        </div>

        <aside>
          <div class="aside-card rail-lessons">
            <h3>دروس الوحدة</h3>
            <ul class="lesson-list">
              ${siblings.map((l) => `<li><a href="#/lesson/${l.id}" class="${l.id === lesson.id ? 'current' : ''}">
                <span class="st ${l.status === 'completed' ? 'done' : ''}"></span>
                <span>${escapeHtml(l.title)}</span></a></li>`).join('') || '<li style="font-size:13px;color:var(--dim)">—</li>'}
            </ul>
          </div>
          <div class="aside-card">
            <h3>تقدّمك في الدرس</h3>
            <div class="ring-wrap">
              <div class="ring" id="lessonRing" style="--p:0"><b>0%</b></div>
              <div style="font-size:13px;color:var(--muted)">كل تمرين صحيح يزيد النسبة.</div>
            </div>
            <div style="margin-top:14px;font-size:12.5px;color:var(--dim)">
              <a href="#/playground" style="color:var(--brand);font-weight:700">افتح الملعب</a> لتجربة أي كود بحرية.
            </div>
          </div>
        </aside>
      </div>
    </div>
  </div>`;

  // نسخ الكود
  root.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.closest('.code-block').querySelector('code').innerText;
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = 'تم النسخ ✓';
        setTimeout(() => { btn.textContent = 'نسخ'; }, 1600);
      } catch { toast('تعذّر النسخ من المتصفح.', 'err'); }
    });
  });

  const updateCounters = () => {
    const count = root.querySelector('#exCount');
    const ring = root.querySelector('#lessonRing');
    const note = root.querySelector('#navNote');
    const pct = total ? Math.round((solvedIds.size / total) * 100) : 0;
    count.textContent = `${solvedIds.size}/${total}`;
    note.textContent = `${solvedIds.size}/${total} تمارين محلولة`;
    ring.style.setProperty('--p', pct);
    ring.querySelector('b').textContent = `${pct}%`;
  };

  root.querySelectorAll('[data-ex]').forEach((card) => {
    const ex = exercises.find((e) => e.id === Number(card.dataset.ex));
    wireExercise(card, ex, (id) => { solvedIds.add(id); updateCounters(); });
  });
  updateCounters();

  root.querySelector('#completeBtn').addEventListener('click', async (event) => {
    if (!state.learner) {
      toast('سجّل الدخول لتحفظ تقدّمك.', 'err');
      location.hash = '#/login';
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const result = await api(`/api/lessons/${lesson.id}/complete`, { method: 'POST' });
      button.textContent = 'درس مكتمل ✓';
      toast(`أحسنت! ${result.solved}/${result.total} تمارين صحيحة (+15 نقطة)`, 'ok');
      if (next_lesson_id) {
        setTimeout(() => { location.hash = `#/lesson/${next_lesson_id}`; }, 900);
      }
    } catch (error) {
      toast(error.message, 'err');
    } finally {
      button.disabled = false;
    }
  });
}

const SAMPLES = {
  'مرحبًا': 'print("مرحبًا بالعالم")\nfor i in range(3):\n    print("سطر", i + 1)\n',
  'قائمة وقاموس': 'student = {"name": "يوسف", "score": 92}\nprint(f"{student[\'name\']}: {student[\'score\']}")\n',
  'دالة': 'def area(w, h):\n    return w * h\n\nprint(area(4, 5))\n',
  'ملف وJSON': 'import json\ndata = {"lang": "python", "level": "متقدم"}\nprint(json.dumps(data, ensure_ascii=False, indent=2))\n',
  'خطأ مقصود': 'print(1 / 0)\n',
};

export function renderPlayground(root) {
  root.innerHTML = `
  <div class="page">
    <div class="wrap">
      <div class="crumbs"><a href="#/">الرئيسية</a><span class="sep">/</span><span>الملعب</span></div>
      <div class="section-head" style="margin-bottom:14px">
        <div><span class="kicker">تجربة حرة</span><h1 style="font-size:clamp(22px,3.4vw,30px);margin:0">ملعب الأكواد</h1>
        <p style="margin:6px 0 0">اكتب بايثون وشغّله على الخادم المحلي. مهلة التنفيذ ٥ ثوانٍ، والحد ٢٥٦ ميغابايت.</p></div>
      </div>
      <div class="samples">
        ${Object.keys(SAMPLES).map((k) => `<button class="chip" type="button" data-sample="${k}">${k}</button>`).join('')}
      </div>
      <div class="pg-grid">
        <div>
          <div class="editor">
            <div class="ed-head"><span class="fn">main.py</span><span class="spacer" style="margin-inline-start:auto"></span><span class="kbd">Ctrl + Enter</span></div>
            <textarea id="code" spellcheck="false">print("مرحبًا بالعالم")\nfor i in range(1, 4):\n    print("السطر", i)\n</textarea>
          </div>
          <div class="pg-actions">
            <button class="btn btn-sm" id="runBtn" type="button">شغّل ▶</button>
            <button class="btn btn-ghost btn-sm" id="clearBtn" type="button">تفريغ</button>
            <span style="font-size:12.5px;color:var(--dim)" id="runMeta"></span>
          </div>
        </div>
        <div class="out-panel">
          <div class="oh" id="outHead"><span class="dot"></span> المخرجات</div>
          <pre id="out" style="display:none"></pre>
          <div class="empty" id="outEmpty">اضغط «شغّل» لترى النتيجة هنا.</div>
        </div>
      </div>
    </div>
  </div>`;

  const codeEl = root.querySelector('#code');
  const out = root.querySelector('#out');
  const outEmpty = root.querySelector('#outEmpty');
  const outHead = root.querySelector('#outHead');
  const meta = root.querySelector('#runMeta');
  const runBtn = root.querySelector('#runBtn');

  const run = async () => {
    runBtn.disabled = true;
    runBtn.textContent = 'يعمل…';
    outEmpty.style.display = 'none';
    out.style.display = 'block';
    out.textContent = '…';
    try {
      const result = await api('/api/playground/run', { method: 'POST', body: { code: codeEl.value }, auth: false });
      const text = [result.stdout, result.stderr].filter(Boolean).join('\n') || '(لا مخرجات)';
      out.textContent = text;
      out.className = result.ok ? '' : 'err';
      outHead.className = `oh ${result.ok ? 'ok' : 'err'}`;
      meta.textContent = `${result.duration_ms} ms · رمز الخروج ${result.exit_code}`;
    } catch (error) {
      out.textContent = error.message;
      out.className = 'err';
      outHead.className = 'oh err';
    } finally {
      runBtn.disabled = false;
      runBtn.textContent = 'شغّل ▶';
    }
  };

  runBtn.addEventListener('click', run);
  root.querySelector('#clearBtn').addEventListener('click', () => { codeEl.value = ''; codeEl.focus(); });
  codeEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); run(); }
    if (event.key === 'Tab') {
      event.preventDefault();
      const { selectionStart: s, selectionEnd: e } = codeEl;
      codeEl.value = `${codeEl.value.slice(0, s)}    ${codeEl.value.slice(e)}`;
      codeEl.selectionStart = codeEl.selectionEnd = s + 4;
    }
  });
  root.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => {
      codeEl.value = SAMPLES[btn.dataset.sample];
      codeEl.focus();
    });
  });
}

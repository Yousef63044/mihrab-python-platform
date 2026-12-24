// تلوين بسيط لأكواد بايثون + أدوات نصية مشتركة
const KEYWORDS = new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case').split(' '));
const BUILTINS = new Set(('print len range int float str bool list dict set tuple sum max min abs round sorted enumerate zip type input open isinstance super property staticmethod classmethod any all map filter join split strip append format isinstance ValueError TypeError KeyError IndexError ZeroDivisionError FileNotFoundError json self').split(' '));

export function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// يعزل المقاطع اللاتينية داخل نص عربي حتى لا يقلبها اتجاه السطر
const LATIN_RUN = /[A-Za-z][A-Za-z0-9_.,;:!?()\[\]{}'"'+\-*/%=<>\\|]*/g;

export function richText(text) {
  const src = String(text ?? '');
  let out = '';
  let last = 0;
  let match;
  LATIN_RUN.lastIndex = 0;
  while ((match = LATIN_RUN.exec(src))) {
    out += escapeHtml(src.slice(last, match.index));
    out += `<bdi dir="ltr">${escapeHtml(match[0])}</bdi>`;
    last = match.index + match[0].length;
  }
  out += escapeHtml(src.slice(last));
  return out;
}

export function highlight(code) {
  const src = String(code ?? '');
  let out = '';
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    // تعليق حتى نهاية السطر
    if (ch === '#') {
      let j = src.indexOf('\n', i);
      if (j === -1) j = src.length;
      out += `<span class="tok-com">${escapeHtml(src.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    // نص بين علامات تنصيص (مع احترام الثلاثية)
    if (ch === '"' || ch === "'") {
      const triple = src.slice(i, i + 3);
      const quote = triple === ch.repeat(3) ? ch.repeat(3) : ch;
      let j = src.indexOf(quote, i + quote.length);
      if (j === -1) j = src.length; else j += quote.length;
      out += `<span class="tok-str">${escapeHtml(src.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    // أرقام
    if (/[0-9]/.test(ch) && !/[A-Za-z_]/.test(src[i - 1] || '')) {
      let j = i;
      while (j < src.length && /[0-9._]/.test(src[j])) j++;
      out += `<span class="tok-num">${src.slice(i, j)}</span>`;
      i = j;
      continue;
    }
    // كلمات
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      const word = src.slice(i, j);
      const after = src.slice(j).match(/^\s*\(/);
      if (KEYWORDS.has(word)) out += `<span class="tok-kw">${word}</span>`;
      else if (BUILTINS.has(word)) out += `<span class="tok-bi">${word}</span>`;
      else if (after) out += `<span class="tok-fn">${word}</span>`;
      else out += escapeHtml(word);
      i = j;
      continue;
    }
    out += escapeHtml(ch);
    i++;
  }
  return out;
}

export function codeBlock(code, { caption = '', copy = true } = {}) {
  return `<div class="code-block">
    <div class="cb-head">
      <span class="lang">python</span>
      ${caption ? `<span class="cap">${escapeHtml(caption)}</span>` : ''}
      <span class="spacer"></span>
      ${copy ? '<button class="copy" type="button" data-copy>نسخ</button>' : ''}
    </div>
    <pre dir="ltr"><code>${highlight(code)}</code></pre>
  </div>`;
}

export function toast(message, kind = '') {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.className = `toast show ${kind}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = 'toast'; }, 2600);
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z'));
  if (Number.isNaN(d.getTime())) return '';
  const diff = (Date.now() - d.getTime()) / 60000;
  if (diff < 1) return 'الآن';
  if (diff < 60) return `قبل ${Math.round(diff)} دقيقة`;
  if (diff < 1440) return `قبل ${Math.round(diff / 60)} ساعة`;
  return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
}

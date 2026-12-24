// الموجّه وتهيئة الواجهة
import { loadSession, state } from './api.js';
import { renderHome, renderCourse, renderDashboard, renderLogin } from './views.js';
import { renderLesson, renderPlayground } from './lesson.js';

const view = document.getElementById('view');

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('pylab.theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f8fc' : '#0a0f1c');
}

function initTheme() {
  const saved = localStorage.getItem('pylab.theme');
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  setTheme(saved || (prefersLight ? 'light' : 'dark'));
  document.getElementById('themeBtn').addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  });
}

function initMenu() {
  const burger = document.getElementById('burger');
  const nav = document.querySelector('.nav');
  burger.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      nav.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }
  });
}

function refreshAuthButton() {
  const btn = document.getElementById('authBtn');
  if (state.learner) {
    btn.textContent = state.learner.name;
    btn.href = '#/dashboard';
  } else {
    btn.textContent = 'دخول';
    btn.href = '#/login';
  }
}

function markNav(route) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === route);
  });
}

async function router() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [, section = '', param = ''] = hash.split('/');
  markNav(section || 'home');
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  try {
    if (section === '' || section === 'home') {
      await renderHome(view);
    } else if (section === 'course') {
      await renderCourse(view);
    } else if (section === 'lesson') {
      await renderLesson(view, Number(param));
    } else if (section === 'dashboard') {
      await renderDashboard(view);
    } else if (section === 'playground') {
      renderPlayground(view);
    } else if (section === 'login') {
      renderLogin(view);
    } else {
      await renderHome(view);
    }
  } catch (error) {
    view.innerHTML = `<div class="page"><div class="wrap"><div class="empty-state"><div class="big">⚠️</div><h2>تعذّر تحميل الصفحة</h2><p>${error.message}</p><a class="btn" href="#/">الرئيسية</a></div></div></div>`;
  }
  refreshAuthButton();
}

async function boot() {
  initTheme();
  initMenu();
  await loadSession();
  refreshAuthButton();
  window.addEventListener('hashchange', router);
  await router();
}

boot();

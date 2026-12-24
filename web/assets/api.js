// طبقة الاتصال بالواجهة البرمجية + حفظ الجلسة محليًا
const TOKEN_KEY = 'pylab.token';

export const state = {
  learner: null,
  token: localStorage.getItem(TOKEN_KEY) || null,
};

export function setToken(token) {
  state.token = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  const text = await response.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = { detail: text }; }
  }
  if (!response.ok) {
    const message = (data && (data.detail || data.message)) || 'حدث خطأ غير متوقع.';
    const error = new Error(typeof message === 'string' ? message : 'تحقق من المدخلات.');
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}

export async function loadSession() {
  if (!state.token) return null;
  try {
    const data = await api('/api/auth/me');
    state.learner = data.learner;
    return data.learner;
  } catch {
    setToken(null);
    state.learner = null;
    return null;
  }
}

export async function login(name, password) {
  const data = await api('/api/auth/login', { method: 'POST', body: { name, password }, auth: false });
  setToken(data.token);
  state.learner = data.learner;
  return data.learner;
}

export async function signup(name, password, goal) {
  const data = await api('/api/auth/signup', { method: 'POST', body: { name, password, goal }, auth: false });
  setToken(data.token);
  state.learner = data.learner;
  return data.learner;
}

export function logout() {
  setToken(null);
  state.learner = null;
}

export const DEMO = { name: 'زائر', password: 'python1234' };

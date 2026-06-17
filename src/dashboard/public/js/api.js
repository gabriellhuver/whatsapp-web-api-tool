let accessToken = localStorage.getItem('accessToken');

function getAccessToken() {
  return accessToken || localStorage.getItem('accessToken');
}

function setSession(data) {
  accessToken = data.accessToken;
  localStorage.setItem('accessToken', data.accessToken);
  if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
  if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
}

function clearSession() {
  accessToken = null;
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
}

async function apiLogin(email, password) {
  const res = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.message || 'Falha no login');
  setSession(data.data);
  return data.data;
}

async function ensureAuth() {
  const token = getAccessToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch('/api/v1/auth/session', { credentials: 'same-origin', headers });
    const data = await res.json();
    if (res.ok && data.data?.user) {
      localStorage.setItem('user', JSON.stringify(data.data.user));
      return;
    }
  } catch {
    // fall through
  }

  clearSession();
  const redirect = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.href = `/dashboard/login?redirect=${redirect}`;
  throw new Error('Não autenticado');
}

async function apiRequest(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(url, { ...options, headers, credentials: 'same-origin' });
  const data = await response.json();

  if (response.status === 401) {
    clearSession();
    window.location.href = '/dashboard/login';
    throw new Error('Sessão expirada');
  }

  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

function logout() {
  const refreshToken = localStorage.getItem('refreshToken');
  fetch('/api/v1/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ refreshToken: refreshToken || '' }),
  }).catch(() => {});
  clearSession();
  window.location.href = '/dashboard/login';
}

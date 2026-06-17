document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('btn-login');
  const errorEl = document.getElementById('login-error');
  const form = e.target;
  const email = form.email.value.trim();
  const password = form.password.value;

  btn.disabled = true;
  errorEl.classList.add('d-none');

  try {
    await apiLogin(email, password);
    const params = new URLSearchParams(window.location.search);
    const redirect = params.get('redirect');
    window.location.href = isSafeRedirect(redirect) ? redirect : '/dashboard';
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
});

function isSafeRedirect(path) {
  return typeof path === 'string'
    && path.startsWith('/dashboard')
    && !path.startsWith('/dashboard/login');
}

async function checkExistingSession() {
  const token = getAccessToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch('/api/v1/auth/session', { credentials: 'same-origin', headers });
    if (!res.ok) {
      clearSession();
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const redirect = params.get('redirect');
    window.location.href = isSafeRedirect(redirect) ? redirect : '/dashboard';
  } catch {
    clearSession();
  }
}

checkExistingSession();

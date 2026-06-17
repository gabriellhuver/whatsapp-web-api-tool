function formatDateTime(date) {
  if (!date) return '—';
  return new Date(date).toLocaleString('pt-BR');
}

function renderKeys(keys) {
  const tbody = document.getElementById('api-keys-table');
  const countEl = document.getElementById('keys-count');
  tbody.innerHTML = '';

  if (!keys.length) {
    tbody.innerHTML = `
      <tr id="keys-empty">
        <td colspan="7" class="text-center text-muted py-4">
          <i class="bi bi-key"></i> Nenhuma API key criada
        </td>
      </tr>`;
    if (countEl) countEl.textContent = '0';
    return;
  }

  if (countEl) countEl.textContent = String(keys.length);

  keys.forEach((key) => {
    const tr = document.createElement('tr');
    tr.dataset.keyId = key.id;
    const statusBadge = key.isActive
      ? '<span class="badge bg-success">Ativa</span>'
      : '<span class="badge bg-secondary">Revogada</span>';

    tr.innerHTML = `
      <td>${escapeHtml(key.name)}</td>
      <td><code>${escapeHtml(key.keyPrefix)}…</code></td>
      <td>${statusBadge}</td>
      <td>${formatDateTime(key.lastUsedAt)}</td>
      <td>${formatDateTime(key.expiresAt)}</td>
      <td>${formatDateTime(key.createdAt)}</td>
      <td class="text-end">
        <div class="btn-group btn-group-sm">
          ${key.isActive ? `<button class="btn btn-outline-warning btn-revoke" data-id="${key.id}" title="Revogar"><i class="bi bi-slash-circle"></i></button>` : ''}
          <button class="btn btn-outline-danger btn-delete" data-id="${key.id}" title="Excluir"><i class="bi bi-trash"></i></button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.btn-revoke').forEach((btn) => {
    btn.addEventListener('click', () => revokeKey(btn.dataset.id));
  });
  tbody.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => deleteKey(btn.dataset.id));
  });
}

async function loadKeys() {
  const res = await apiRequest('/api/v1/api-keys');
  const keys = Array.isArray(res.data) ? res.data : [];
  renderKeys(keys);
}

async function createKey() {
  const form = document.getElementById('createKeyForm');
  const formData = new FormData(form);
  const payload = { name: formData.get('name').trim() };
  const expiresAt = formData.get('expiresAt');
  if (expiresAt) payload.expiresAt = new Date(expiresAt).toISOString();

  const btn = document.getElementById('btnCreateKey');
  btn.disabled = true;

  try {
    const res = await apiRequest('/api/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    bootstrap.Modal.getInstance(document.getElementById('createKeyModal'))?.hide();
    form.reset();

    if (res.data?.key) {
      document.getElementById('created-key-value').value = res.data.key;
      new bootstrap.Modal(document.getElementById('showKeyModal')).show();
    }

    showToast('API key criada', 'success');
    await loadKeys();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function revokeKey(id) {
  if (!confirm('Revogar esta API key? Integrações que a usam deixarão de funcionar.')) return;
  try {
    await apiRequest(`/api/v1/api-keys/${id}/revoke`, { method: 'POST' });
    showToast('API key revogada', 'warning');
    await loadKeys();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteKey(id) {
  if (!confirm('Excluir permanentemente esta API key?')) return;
  try {
    await apiRequest(`/api/v1/api-keys/${id}`, { method: 'DELETE' });
    showToast('API key excluída', 'success');
    await loadKeys();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.getElementById('btnCreateKey')?.addEventListener('click', createKey);

document.getElementById('btn-copy-key')?.addEventListener('click', async () => {
  const input = document.getElementById('created-key-value');
  try {
    await navigator.clipboard.writeText(input.value);
    showToast('Copiado!', 'success');
  } catch {
    input.select();
    document.execCommand('copy');
    showToast('Copiado!', 'success');
  }
});

async function init() {
  await ensureAuth();
  renderUserMenu();

  const user = getStoredUser();
  if (user && user.role !== 'admin') {
    showToast('Acesso restrito a administradores', 'error');
    setTimeout(() => { window.location.href = '/dashboard'; }, 1200);
    return;
  }

  await loadKeys();
}

init().catch((err) => showToast(err.message, 'error'));

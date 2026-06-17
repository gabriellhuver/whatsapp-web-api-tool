const EVENT_LABELS = {
  'instance.created': 'Instância criada',
  'instance.deleted': 'Instância excluída',
  'instance.status': 'Status da instância',
  'instance.qr': 'QR Code gerado',
  'instance.error': 'Erro na instância',
  'instance.started': 'Instância iniciada',
  'instance.stopped': 'Instância parada',
  'instance.logout': 'Logout da instância',
  'message.sent': 'Mensagem enviada',
  qr: 'QR (WhatsApp)',
  ready: 'Pronto (WhatsApp)',
  authenticated: 'Autenticado',
  auth_failure: 'Falha de autenticação',
  disconnected: 'Desconectado',
  message: 'Mensagem recebida',
  message_create: 'Mensagem criada',
  message_revoke_everyone: 'Revogação (todos)',
  message_revoke_me: 'Revogação (eu)',
  group_join: 'Entrada em grupo',
  group_leave: 'Saída de grupo',
  group_update: 'Grupo atualizado',
  contact_changed: 'Contato alterado',
};

const PLATFORM_EVENTS = [
  'instance.created', 'instance.deleted', 'instance.status', 'instance.qr',
  'instance.error', 'instance.started', 'instance.stopped', 'instance.logout', 'message.sent',
];

let availableEvents = [];
let instances = [];

function eventLabel(event) {
  return EVENT_LABELS[event] || event;
}

function truncateUrl(url, max = 42) {
  if (!url || url.length <= max) return url;
  return `${url.slice(0, max)}…`;
}

function renderEventCheckboxes(selected = []) {
  const container = document.getElementById('events-container');
  container.innerHTML = '';

  const platform = availableEvents.filter((e) => PLATFORM_EVENTS.includes(e));
  const whatsapp = availableEvents.filter((e) => !PLATFORM_EVENTS.includes(e));

  [
    { title: 'Plataforma', events: platform },
    { title: 'WhatsApp', events: whatsapp },
  ].forEach(({ title, events }) => {
    if (!events.length) return;
    const col = document.createElement('div');
    col.className = 'col-12';
    col.innerHTML = `<h6 class="text-muted mb-2">${title}</h6>`;
    const grid = document.createElement('div');
    grid.className = 'row g-2';

    events.forEach((event) => {
      const checked = selected.includes(event) ? 'checked' : '';
      const item = document.createElement('div');
      item.className = 'col-md-6 col-lg-4';
      item.innerHTML = `
        <div class="form-check">
          <input class="form-check-input event-checkbox" type="checkbox" value="${escapeHtml(event)}" id="evt-${escapeHtml(event)}" ${checked}>
          <label class="form-check-label small" for="evt-${escapeHtml(event)}">${escapeHtml(eventLabel(event))}</label>
        </div>`;
      grid.appendChild(item);
    });

    col.appendChild(grid);
    container.appendChild(col);
  });
}

function getSelectedEvents() {
  return [...document.querySelectorAll('.event-checkbox:checked')].map((el) => el.value);
}

function renderInstancesSelect(selectedId = '') {
  const select = document.getElementById('webhook-instance');
  select.innerHTML = '<option value="">Todas as instâncias</option>';
  instances.forEach((inst) => {
    const opt = document.createElement('option');
    opt.value = inst.id;
    opt.textContent = inst.name;
    if (selectedId && inst.id === selectedId) opt.selected = true;
    select.appendChild(opt);
  });
}

function renderWebhooks(webhooks) {
  const tbody = document.getElementById('webhooks-table');
  const countEl = document.getElementById('webhooks-count');
  tbody.innerHTML = '';

  if (!webhooks.length) {
    tbody.innerHTML = `
      <tr id="webhooks-empty">
        <td colspan="7" class="text-center text-muted py-4">
          <i class="bi bi-broadcast"></i> Nenhum webhook configurado
        </td>
      </tr>`;
    if (countEl) countEl.textContent = '0';
    return;
  }

  if (countEl) countEl.textContent = String(webhooks.length);

  webhooks.forEach((hook) => {
    const tr = document.createElement('tr');
    const instanceName = hook.instanceId?.name || 'Todas';
    const eventsPreview = hook.events.slice(0, 3).map(eventLabel).join(', ');
    const more = hook.events.length > 3 ? ` +${hook.events.length - 3}` : '';
    const statusBadge = hook.isActive
      ? '<span class="badge bg-success">Ativo</span>'
      : '<span class="badge bg-secondary">Inativo</span>';
    const lastError = hook.lastError
      ? `<br><small class="text-danger" title="${escapeHtml(hook.lastError)}">Erro recente</small>`
      : '';

    tr.innerHTML = `
      <td>${escapeHtml(hook.name)}</td>
      <td><code title="${escapeHtml(hook.url)}">${escapeHtml(truncateUrl(hook.url))}</code></td>
      <td>${escapeHtml(instanceName)}</td>
      <td><small>${escapeHtml(eventsPreview)}${more}</small></td>
      <td>${statusBadge}${lastError}</td>
      <td>${formatDateTime(hook.lastTriggeredAt)}</td>
      <td class="text-end">
        <div class="btn-group btn-group-sm">
          <button class="btn btn-outline-info btn-test" data-id="${hook.id}" title="Testar"><i class="bi bi-lightning"></i></button>
          <button class="btn btn-outline-primary btn-edit" data-id="${hook.id}" title="Editar"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-outline-danger btn-delete" data-id="${hook.id}" title="Excluir"><i class="bi bi-trash"></i></button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('.btn-test').forEach((btn) => {
    btn.addEventListener('click', () => testWebhook(btn.dataset.id));
  });
  tbody.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.id));
  });
  tbody.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => deleteWebhook(btn.dataset.id));
  });
}

function resetForm() {
  document.getElementById('webhookForm').reset();
  document.getElementById('webhook-id').value = '';
  document.getElementById('webhook-active').checked = true;
  document.getElementById('webhookModalTitle').innerHTML = '<i class="bi bi-plus-circle"></i> Novo Webhook';
  renderEventCheckboxes([]);
  renderInstancesSelect();
}

function openCreateModal() {
  resetForm();
  new bootstrap.Modal(document.getElementById('webhookModal')).show();
}

async function openEditModal(id) {
  const res = await apiRequest('/api/v1/webhooks');
  const hook = (Array.isArray(res.data) ? res.data : []).find((w) => w.id === id);
  if (!hook) {
    showToast('Webhook não encontrado', 'error');
    return;
  }

  document.getElementById('webhook-id').value = hook.id;
  document.getElementById('webhookModalTitle').innerHTML = '<i class="bi bi-pencil"></i> Editar Webhook';
  document.querySelector('[name="name"]').value = hook.name;
  document.querySelector('[name="url"]').value = hook.url;
  document.querySelector('[name="secret"]').value = '';
  document.getElementById('webhook-active').checked = hook.isActive !== false;
  renderInstancesSelect(hook.instanceId?.id || hook.instanceId || '');
  renderEventCheckboxes(hook.events || []);
  new bootstrap.Modal(document.getElementById('webhookModal')).show();
}

async function loadWebhooks() {
  const res = await apiRequest('/api/v1/webhooks');
  renderWebhooks(Array.isArray(res.data) ? res.data : []);
}

async function loadEvents() {
  const res = await apiRequest('/api/v1/webhooks/events');
  availableEvents = Array.isArray(res.data) ? res.data : [];
  renderEventCheckboxes([]);
}

async function loadInstances() {
  const res = await apiRequest('/api/v1/instances?limit=100');
  instances = Array.isArray(res.data) ? res.data : [];
  renderInstancesSelect();
}

async function saveWebhook() {
  const form = document.getElementById('webhookForm');
  const id = document.getElementById('webhook-id').value;
  const events = getSelectedEvents();

  if (!events.length) {
    showToast('Selecione pelo menos um evento', 'error');
    return;
  }

  const payload = {
    name: form.name.value.trim(),
    url: form.url.value.trim(),
    events,
    instanceId: form.instanceId.value || null,
    isActive: document.getElementById('webhook-active').checked,
  };

  const secret = form.secret.value.trim();
  if (secret) payload.secret = secret;

  const btn = document.getElementById('btn-save-webhook');
  btn.disabled = true;

  try {
    if (id) {
      await apiRequest(`/api/v1/webhooks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Webhook atualizado', 'success');
    } else {
      await apiRequest('/api/v1/webhooks', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('Webhook criado', 'success');
    }

    bootstrap.Modal.getInstance(document.getElementById('webhookModal'))?.hide();
    await loadWebhooks();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

async function testWebhook(id) {
  try {
    await apiRequest(`/api/v1/webhooks/${id}/test`, { method: 'POST' });
    showToast('Teste enfileirado — verifique seu endpoint', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteWebhook(id) {
  if (!confirm('Excluir este webhook?')) return;
  try {
    await apiRequest(`/api/v1/webhooks/${id}`, { method: 'DELETE' });
    showToast('Webhook excluído', 'success');
    await loadWebhooks();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

document.getElementById('btn-new-webhook')?.addEventListener('click', openCreateModal);
document.getElementById('btn-save-webhook')?.addEventListener('click', saveWebhook);
document.getElementById('btn-select-all-events')?.addEventListener('click', () => {
  document.querySelectorAll('.event-checkbox').forEach((el) => { el.checked = true; });
});
document.getElementById('btn-clear-events')?.addEventListener('click', () => {
  document.querySelectorAll('.event-checkbox').forEach((el) => { el.checked = false; });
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

  await Promise.all([loadEvents(), loadInstances(), loadWebhooks()]);
}

init().catch((err) => showToast(err.message, 'error'));

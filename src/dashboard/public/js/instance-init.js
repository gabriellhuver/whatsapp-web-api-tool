const instanceId = window.INSTANCE_ID;
let lastStatus = document.getElementById('instance-status')?.dataset.status || null;
let uptimeInterval = null;
const seenLogIds = new Set();

function appendLog(log) {
  if (!log?.message) return;
  if (log.id) {
    if (seenLogIds.has(log.id)) return;
    seenLogIds.add(log.id);
  }
  const container = document.getElementById('log-container');
  const empty = document.getElementById('logs-empty');
  if (empty) empty.remove();

  const div = document.createElement('div');
  div.className = `log-entry log-${(log.level || 'info').toLowerCase()}`;
  const levelClass = log.level === 'ERROR' ? 'danger' : log.level === 'WARN' ? 'warning' : 'info';
  div.innerHTML = `
    <span class="log-time">${formatTime(log.createdAt)}</span>
    <span class="badge bg-${levelClass}">${escapeHtml(log.level || 'INFO')}</span>
    ${log.event ? `<span class="badge bg-dark log-event">${escapeHtml(eventLabel(log.event))}</span>` : ''}
    <span class="log-msg">${escapeHtml(log.message)}</span>`;
  container.prepend(div);
  while (container.children.length > 100) container.lastChild.remove();
}

function appendEvent(evt) {
  const name = evt?.event;
  if (!name || SKIP_EVENTS.has(name)) return;

  const tbody = document.getElementById('events-table');
  const empty = document.getElementById('events-empty');
  if (empty) empty.remove();

  const tr = document.createElement('tr');
  const summary = evt.summary ? `<small class="text-muted d-block mt-1">${escapeHtml(evt.summary)}</small>` : '';
  tr.innerHTML = `
    <td><small>${formatTime(evt.createdAt)}</small></td>
    <td>
      <span class="event-tag event-${escapeHtml(name)}">${escapeHtml(eventLabel(name))}</span>
      ${summary}
    </td>`;
  tbody.prepend(tr);
  while (tbody.children.length > 50) tbody.lastChild.remove();
}

function setActionLoading(loading) {
  document.querySelectorAll('#btn-start, #btn-stop, #btn-restart, #btn-logout').forEach((btn) => {
    btn.disabled = loading;
  });
}

function startUptimeCounter(seconds) {
  const el = document.getElementById('profile-uptime');
  if (!el) return;
  if (uptimeInterval) clearInterval(uptimeInterval);
  let uptime = Number(seconds) || 0;
  el.textContent = formatUptime(uptime);
  uptimeInterval = setInterval(() => {
    uptime += 1;
    el.textContent = formatUptime(uptime);
  }, 1000);
}

function formatUptime(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

document.getElementById('btn-start')?.addEventListener('click', async () => {
  setActionLoading(true);
  try {
    await apiRequest(`/api/v1/instances/${instanceId}/start`, { method: 'POST' });
    showToast('Instância iniciando...', 'info');
  } catch (err) {
    showToast(err.message, 'error');
    setActionLoading(false);
  }
});

document.getElementById('btn-stop')?.addEventListener('click', async () => {
  setActionLoading(true);
  try {
    await apiRequest(`/api/v1/instances/${instanceId}/stop`, { method: 'POST' });
    showToast('Instância parada', 'warning');
    if (uptimeInterval) clearInterval(uptimeInterval);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setActionLoading(false);
  }
});

document.getElementById('btn-restart')?.addEventListener('click', async () => {
  setActionLoading(true);
  try {
    await apiRequest(`/api/v1/instances/${instanceId}/restart`, { method: 'POST' });
    showToast('Reiniciando...', 'info');
  } catch (err) {
    showToast(err.message, 'error');
    setActionLoading(false);
  }
});

document.getElementById('btn-logout')?.addEventListener('click', async () => {
  if (!confirm('Deslogar WhatsApp? Será necessário escanear o QR novamente.')) return;
  setActionLoading(true);
  try {
    await apiRequest(`/api/v1/instances/${instanceId}/logout`, { method: 'POST' });
    showToast('Logout realizado', 'warning');
    if (uptimeInterval) clearInterval(uptimeInterval);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    setActionLoading(false);
  }
});

document.getElementById('btn-pairing')?.addEventListener('click', async () => {
  const phone = document.getElementById('phone-number').value.trim();
  if (!phone) return showToast('Informe o número com DDI', 'warning');
  try {
    const res = await apiRequest(`/api/v1/instances/${instanceId}/pairing-code`, {
      method: 'POST',
      body: JSON.stringify({ phoneNumber: phone }),
    });
    document.getElementById('pairing-code').textContent = res.data.code;
    showToast('Código de pareamento gerado', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
});

document.getElementById('btn-load-chats')?.addEventListener('click', loadChats);

document.getElementById('btn-send-message')?.addEventListener('click', async () => {
  const to = document.getElementById('msg-to').value.trim();
  const message = document.getElementById('msg-body').value.trim();
  if (!to || !message) return showToast('Preencha destino e mensagem', 'warning');

  const btn = document.getElementById('btn-send-message');
  btn.disabled = true;
  try {
    await apiRequest('/api/v1/messages/send', {
      method: 'POST',
      body: JSON.stringify({ instanceId, to, message }),
    });
    document.getElementById('msg-body').value = '';
    showToast('Mensagem enviada', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
});

async function loadChats() {
  const btn = document.getElementById('btn-load-chats');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Carregando';
  try {
    const res = await apiRequest(`/api/v1/chats?instanceId=${instanceId}`);
    const tbody = document.getElementById('chats-table');
    const empty = document.getElementById('chats-empty');
    if (empty) empty.remove();
    tbody.innerHTML = '';
    const chats = (res.data || []).slice(0, 20);
    if (!chats.length) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted py-3">Nenhum chat encontrado</td></tr>';
    } else {
      chats.forEach((chat) => {
        const tr = document.createElement('tr');
        tr.className = 'chat-row';
        tr.dataset.chatId = chat.id;
        tr.innerHTML = `
          <td>${escapeHtml(chat.name || chat.id)}</td>
          <td><span class="badge ${chat.isGroup ? 'bg-purple' : 'bg-secondary'}">${chat.isGroup ? 'Grupo' : 'Chat'}</span></td>
          <td>${chat.unreadCount || 0}</td>`;
        tr.addEventListener('click', () => {
          document.getElementById('msg-to').value = chat.id;
        });
        tbody.appendChild(tr);
      });
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-arrow-clockwise"></i> Atualizar';
  }
}

function showQR(data) {
  const img = document.getElementById('qr-image');
  const placeholder = document.getElementById('qr-placeholder');
  const wrapper = document.getElementById('qr-wrapper');
  if (!img || !data?.qrImage) return;
  img.src = data.qrImage;
  img.classList.remove('d-none');
  placeholder?.classList.add('d-none');
  wrapper?.classList.add('has-qr');
}

function updateProfile(data) {
  if (data.phoneNumber) document.getElementById('profile-phone').textContent = data.phoneNumber;
  if (data.pushName) document.getElementById('profile-name').textContent = data.pushName;
  if (data.platform) document.getElementById('profile-platform').textContent = data.platform;
  if (data.uptime != null) startUptimeCounter(data.uptime);
  if (data.profilePicture) {
    const avatar = document.getElementById('profile-avatar');
    if (avatar) {
      avatar.src = data.profilePicture;
      avatar.classList.remove('d-none');
    }
  }
}

function handleStatus(data) {
  if (data.instanceId && data.instanceId !== instanceId) return;
  const badge = document.getElementById('instance-status');
  if (data.status) updateStatusBadgeEl(badge, data.status);
  updateProfile(data);
  setActionLoading(['STARTING', 'CONNECTING'].includes(data.status));

  if (data.status === 'CONNECTED' && lastStatus !== 'CONNECTED') {
    document.getElementById('qr-wrapper')?.classList.remove('has-qr');
    document.getElementById('qr-image')?.classList.add('d-none');
    document.getElementById('qr-placeholder')?.classList.remove('d-none');
    showToast('WhatsApp conectado!', 'success');
    loadChats().catch(() => {});
  }

  lastStatus = data.status || lastStatus;
}

async function init() {
  if (!instanceId) throw new Error('ID da instância não encontrado');
  document.querySelectorAll('[data-log-id]').forEach((el) => {
    if (el.dataset.logId) seenLogIds.add(el.dataset.logId);
  });
  await ensureAuth();
  renderUserMenu();

  if (lastStatus === 'CONNECTED') {
    loadChats().catch(() => {});
    const uptimeText = document.getElementById('profile-uptime')?.textContent || '0s';
    const match = uptimeText.match(/(\d+)/);
    if (match) startUptimeCounter(parseInt(match[1], 10));
  }

  onDashboardSocketConnect((socket) => {
    socket.emit('join:instance', instanceId);

    socket.on('instance:qr', (data) => {
      if (data.instanceId && data.instanceId !== instanceId) return;
      showQR(data);
      updateStatusBadgeEl(document.getElementById('instance-status'), 'WAITING_QR');
    });

    socket.on('instance:status', handleStatus);
    socket.on('instance:log', appendLog);
    socket.on('instance:event', appendEvent);
    socket.on('instance:error', (data) => showToast(data.error || 'Erro na instância', 'error'));
    socket.on('instance:pairing_code', (data) => {
      if (data.instanceId && data.instanceId !== instanceId) return;
      document.getElementById('pairing-code').textContent = data.code;
    });
    socket.on('message:sent', () => showToast('Mensagem entregue', 'success'));
  });
}

init().catch((err) => showToast(err.message, 'error'));

function updateRow(instanceId, data) {
  const row = document.querySelector(`tr[data-instance-id="${instanceId}"]`);
  if (!row) return;

  if (data.status) {
    const badge = row.querySelector('.status-badge');
    updateStatusBadgeEl(badge, data.status);
  }
  if (data.phoneNumber) {
    const cell = row.querySelector('.cell-phone');
    if (cell) cell.textContent = data.phoneNumber;
  }
  if (data.platform) {
    const cell = row.querySelector('.cell-platform');
    if (cell) cell.textContent = data.platform;
  }
  if (data.lastActivityAt || data.status) {
    const cell = row.querySelector('.cell-activity');
    if (cell) cell.textContent = formatDateTime(data.lastActivityAt || new Date());
  }
}

async function refreshInstancesFromApi() {
  const res = await apiRequest('/api/v1/instances');
  const items = Array.isArray(res.data) ? res.data : [];
  items.forEach((inst) => updateRow(inst.id, inst));
}

async function init() {
  await ensureAuth();
  renderUserMenu();
  await refreshInstancesFromApi().catch(() => {});

  onDashboardSocketConnect((socket) => {
    socket.emit('join:dashboard');

    socket.on('dashboard:stats', (stats) => updateStatsUI(stats));

    socket.on('instance:status', (data) => {
      if (!data.instanceId) return;
      updateRow(data.instanceId, data);
    });

    socket.on('instance:updated', (data) => {
      if (!data.instanceId) return;
      updateRow(data.instanceId, data);
    });

    socket.on('instance:qr', (data) => {
      if (!data.instanceId) return;
      updateRow(data.instanceId, { status: 'WAITING_QR' });
    });

    socket.on('instance:deleted', (data) => {
      const row = document.querySelector(`tr[data-instance-id="${data.instanceId}"]`);
      if (row) row.remove();
      showToast('Instância removida', 'warning');
    });
  });
}

document.getElementById('btnCreateInstance')?.addEventListener('click', async () => {
  const form = document.getElementById('createInstanceForm');
  const formData = new FormData(form);
  const btn = document.getElementById('btnCreateInstance');
  btn.disabled = true;
  try {
    await apiRequest('/api/v1/instances', {
      method: 'POST',
      body: JSON.stringify({
        name: formData.get('name'),
        description: formData.get('description'),
      }),
    });
    showToast('Instância criada!', 'success');
    bootstrap.Modal.getInstance(document.getElementById('createInstanceModal'))?.hide();
    setTimeout(() => location.reload(), 600);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
  }
});

document.querySelectorAll('.btn-start').forEach((btn) => {
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiRequest(`/api/v1/instances/${btn.dataset.id}/start`, { method: 'POST' });
      updateRow(btn.dataset.id, { status: 'STARTING' });
      showToast('Instância iniciando...', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
});

document.querySelectorAll('.btn-stop').forEach((btn) => {
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiRequest(`/api/v1/instances/${btn.dataset.id}/stop`, { method: 'POST' });
      updateRow(btn.dataset.id, { status: 'DISCONNECTED' });
      showToast('Instância parada', 'warning');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
});

document.querySelectorAll('.btn-restart').forEach((btn) => {
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await apiRequest(`/api/v1/instances/${btn.dataset.id}/restart`, { method: 'POST' });
      updateRow(btn.dataset.id, { status: 'STARTING' });
      showToast('Reiniciando instância...', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
});

document.querySelectorAll('.btn-delete').forEach((btn) => {
  btn.addEventListener('click', async () => {
    if (!confirm('Excluir instância?')) return;
    try {
      await apiRequest(`/api/v1/instances/${btn.dataset.id}`, { method: 'DELETE' });
      document.querySelector(`tr[data-instance-id="${btn.dataset.id}"]`)?.remove();
      showToast('Instância excluída', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
});

init().catch((err) => showToast(err.message, 'error'));

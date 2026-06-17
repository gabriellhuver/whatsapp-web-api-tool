const STATUS_COLORS = {
  CREATED: 'secondary',
  STARTING: 'info',
  WAITING_QR: 'warning',
  WAITING_PAIRING_CODE: 'warning',
  CONNECTING: 'info',
  CONNECTED: 'success',
  DISCONNECTED: 'secondary',
  LOGGED_OUT: 'dark',
  CONFLICT: 'danger',
  ERROR: 'danger',
};

const STATUS_LABELS = {
  CREATED: 'Criada',
  STARTING: 'Iniciando',
  WAITING_QR: 'Aguardando QR',
  WAITING_PAIRING_CODE: 'Aguardando código',
  CONNECTING: 'Conectando',
  CONNECTED: 'Conectada',
  DISCONNECTED: 'Desconectada',
  LOGGED_OUT: 'Deslogada',
  CONFLICT: 'Conflito',
  ERROR: 'Erro',
};

const EVENT_LABELS = {
  qr: 'QR Code gerado',
  ready: 'WhatsApp conectado',
  authenticated: 'Autenticado',
  auth_failure: 'Falha na autenticação',
  loading_screen: 'Carregando WhatsApp',
  disconnected: 'Desconectado',
  message: 'Mensagem recebida',
  message_create: 'Mensagem enviada',
  message_revoke_everyone: 'Mensagem apagada (todos)',
  message_revoke_me: 'Mensagem apagada',
  group_join: 'Entrada em grupo',
  group_leave: 'Saída de grupo',
  group_update: 'Grupo atualizado',
  contact_changed: 'Contato alterado',
  change_state: 'Estado alterado',
  remote_session_saved: 'Sessão salva',
  instance_created: 'Instância criada',
  instance_started: 'Instância iniciada',
  instance_stopped: 'Instância parada',
  logout: 'Logout realizado',
  start_error: 'Erro ao iniciar',
};

const SKIP_EVENTS = new Set(['loading_screen', 'change_state', 'remote_session_saved', 'contact_changed']);

function formatTime(date) {
  return new Date(date || Date.now()).toLocaleTimeString('pt-BR');
}

function formatDateTime(date) {
  if (!date) return '-';
  return new Date(date).toLocaleString('pt-BR');
}

function eventLabel(name) {
  if (!name) return 'Evento desconhecido';
  return EVENT_LABELS[name] || name.replace(/_/g, ' ');
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status || '-';
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const id = `toast-${Date.now()}`;
  const colors = { info: 'text-bg-primary', success: 'text-bg-success', warning: 'text-bg-warning', error: 'text-bg-danger' };
  container.insertAdjacentHTML('beforeend', `
    <div id="${id}" class="toast align-items-center ${colors[type] || colors.info} border-0" role="alert">
      <div class="d-flex">
        <div class="toast-body">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    </div>`);
  const el = document.getElementById(id);
  const toast = new bootstrap.Toast(el, { delay: 3500 });
  toast.show();
  el.addEventListener('hidden.bs.toast', () => el.remove());
}

function setConnectionStatus(state) {
  const el = document.getElementById('socket-status');
  if (!el) return;

  const states = {
    connected: { className: 'connected', html: '<i class="bi bi-wifi"></i> Tempo real' },
    connecting: { className: 'disconnected', html: '<i class="bi bi-arrow-repeat"></i> Conectando...' },
    disconnected: { className: 'disconnected', html: '<i class="bi bi-wifi-off"></i> Reconectando...' },
  };

  const current = states[state] || states.disconnected;
  el.className = `socket-indicator ${current.className}`;
  el.innerHTML = current.html;
}

let dashboardSocket = null;
const pendingSocketCallbacks = [];

function initDashboardSocket() {
  if (dashboardSocket) return dashboardSocket;

  if (typeof getAccessToken !== 'function' || !getAccessToken()) {
    setConnectionStatus('disconnected');
    return null;
  }

  setConnectionStatus('connecting');
  const token = typeof getAccessToken === 'function' ? getAccessToken() : null;
  dashboardSocket = io(token ? { auth: { token } } : {});

  dashboardSocket.on('connect', () => {
    setConnectionStatus('connected');
    dashboardSocket.emit('join:dashboard');
    const callbacks = pendingSocketCallbacks.splice(0);
    callbacks.forEach((cb) => cb(dashboardSocket));
  });

  dashboardSocket.on('disconnect', () => setConnectionStatus('disconnected'));
  dashboardSocket.on('connect_error', () => setConnectionStatus('disconnected'));

  return dashboardSocket;
}

function onDashboardSocketConnect(callback) {
  initDashboardSocket();
  if (dashboardSocket?.connected) {
    callback(dashboardSocket);
    return dashboardSocket;
  }
  pendingSocketCallbacks.push(callback);
  return dashboardSocket;
}

function createSocket(onConnect) {
  return onDashboardSocketConnect(onConnect);
}

function autoInitDashboardSocket() {
  const el = document.getElementById('socket-status');
  if (!el) return;

  if (window.location.pathname.startsWith('/dashboard/login')) {
    el.style.display = 'none';
    return;
  }

  initDashboardSocket();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoInitDashboardSocket);
} else {
  autoInitDashboardSocket();
}

function updateStatusBadgeEl(badge, status) {
  if (!badge || !status) return;
  badge.textContent = statusLabel(status);
  badge.dataset.status = status;
  badge.className = `badge status-badge status-pill bg-${STATUS_COLORS[status] || 'secondary'}`;
}

function updateStatsUI(stats) {
  if (!stats) return;
  const map = {
    'stat-total': stats.totalInstances,
    'stat-connected': stats.connected,
    'stat-disconnected': stats.disconnected,
    'stat-errors': stats.errors,
    'stat-messages': stats.messagesToday,
  };
  Object.entries(map).forEach(([id, value]) => {
    const el = document.getElementById(id);
    if (el && value != null) el.textContent = value;
  });
}

function renderUserMenu() {
  const el = document.getElementById('user-menu');
  if (!el || typeof getStoredUser !== 'function') return;
  const user = getStoredUser();
  if (!user) return;
  el.innerHTML = `
    <span class="nav-user text-secondary small">${escapeHtml(user.name || user.email)}</span>
    <button class="btn btn-sm btn-outline-secondary" id="btn-logout-nav" type="button">
      <i class="bi bi-box-arrow-right"></i> Sair
    </button>`;
  document.getElementById('btn-logout-nav')?.addEventListener('click', logout);
}

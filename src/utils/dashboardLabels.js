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

const SKIP_UI_EVENTS = ['loading_screen', 'change_state', 'remote_session_saved', 'contact_changed'];

const CURATED_LOG_EVENTS = [
  'ready',
  'auth_failure',
  'qr',
  'instance_started',
  'instance_stopped',
  'logout',
  'start_error',
  'authenticated',
];

const { buildMessageLogSummary, normalizeMessagePayload } = require('./messageEvents');

function eventLabel(name) {
  if (!name) return 'Evento desconhecido';
  return EVENT_LABELS[name] || name.replace(/_/g, ' ');
}

function statusLabel(status) {
  return STATUS_LABELS[status] || status || '-';
}

function summarizeEventPayload(event, payload) {
  if (!payload) return null;

  if (event === 'message' || event === 'message_create') {
    return buildMessageLogSummary(payload);
  }

  if (event === 'group_join' || event === 'group_leave' || event === 'group_update') {
    const data = Array.isArray(payload) ? payload[0] : payload;
    const who = data?.author || data?.id?.participant || data?.chatId;
    const chat = who ? String(who).split('@')[0].slice(-8) : null;
    return chat ? `Atividade em grupo ···${chat}` : 'Atividade em grupo';
  }

  if (event === 'contact_changed') {
    return 'Contato atualizado';
  }

  if (event === 'disconnected') {
    const reason = Array.isArray(payload) ? payload[0] : payload;
    return typeof reason === 'string' ? `Desconectado: ${reason}` : 'Sessão encerrada';
  }

  if (event === 'message_revoke_everyone' || event === 'message_revoke_me') {
    const data = normalizeMessagePayload(payload) || (Array.isArray(payload) ? payload[0] : payload);
    const who = data?.fromMe ? 'Você' : 'Contato';
    return `${who} apagou uma mensagem`;
  }

  if (event === 'authenticated') {
    return 'Sessão autenticada';
  }

  return null;
}

module.exports = {
  STATUS_COLORS,
  STATUS_LABELS,
  EVENT_LABELS,
  SKIP_UI_EVENTS,
  CURATED_LOG_EVENTS,
  eventLabel,
  statusLabel,
  summarizeEventPayload,
};

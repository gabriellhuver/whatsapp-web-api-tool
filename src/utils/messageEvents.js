const MESSAGE_EVENTS = new Set(['message', 'message_create']);

const MEDIA_LABELS = {
  image: 'Imagem',
  video: 'Vídeo',
  audio: 'Áudio',
  ptt: 'Áudio',
  sticker: 'Figurinha',
  document: 'Arquivo',
  location: 'Localização',
  vcard: 'Contato',
  multi_vcard: 'Contatos',
  order: 'Pedido',
  product: 'Produto',
  poll: 'Enquete',
  reaction: 'Reação',
};

function normalizeMessagePayload(payload) {
  if (!payload) return null;
  const data = Array.isArray(payload) ? payload[0] : payload;
  if (!data || typeof data !== 'object') return null;
  return data;
}

function isStatusChat(data) {
  const from = data.from || '';
  const to = data.to || '';
  const type = data.type || '';

  if (from === 'status@broadcast' || to === 'status@broadcast') return true;
  if (from.includes('status') || to.includes('status')) return true;
  if (type === 'status' || type === 'broadcast_notification' || type === 'e2e_notification') {
    return true;
  }
  if (type === 'notification_template' || type === 'gp2' || type === 'revoked') return true;

  return false;
}

function shouldSkipMessageEvent(payload) {
  const data = normalizeMessagePayload(payload);
  if (!data) return true;
  return isStatusChat(data);
}

function shouldQueueMessageEvent(eventName, payload) {
  if (!MESSAGE_EVENTS.has(eventName)) return true;

  const data = normalizeMessagePayload(payload);
  if (!data || shouldSkipMessageEvent(payload)) return false;

  // Um único log por mensagem: recebidas só em "message", enviadas só em "message_create"
  if (eventName === 'message') return !data.fromMe;
  if (eventName === 'message_create') return !!data.fromMe;

  return false;
}

function getMessageDedupeKey(instanceId, payload) {
  const data = normalizeMessagePayload(payload);
  if (!data) return null;

  if (data.id) return `${instanceId}:msg:${data.id}`;

  const chat = data.fromMe ? data.to : data.from;
  const stamp = data.timestamp || '';
  const body = (data.body || data.type || '').trim().slice(0, 80);
  return `${instanceId}:msg:${chat}:${stamp}:${body}`;
}

function formatPhone(number) {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits) return 'Contato';
  if (digits.length >= 12) {
    return `+${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4)}`;
  }
  return `+${digits}`;
}

function formatChatLabel(data) {
  const chatId = data.fromMe ? data.to : data.from;
  if (!chatId) return 'Chat';

  const id = chatId.split('@')[0];
  if (chatId.endsWith('@g.us')) return `Grupo ···${id.slice(-8)}`;
  if (chatId.endsWith('@c.us')) return formatPhone(id);
  if (chatId.includes('status')) return 'Status';
  return id;
}

function formatMessageContent(data) {
  const body = (data.body || '').trim();
  if (body) {
    return body.length > 120 ? `${body.slice(0, 120)}…` : body;
  }

  if (data.hasMedia || MEDIA_LABELS[data.type]) {
    return `[${MEDIA_LABELS[data.type] || 'Mídia'}]`;
  }

  return '[sem texto]';
}

function buildMessageLogSummary(payload) {
  const data = normalizeMessagePayload(payload);
  if (!data) return null;

  const direction = data.fromMe ? 'Enviada' : 'Recebida';
  const chat = formatChatLabel(data);
  const content = formatMessageContent(data);

  return `${direction} · ${chat}: ${content}`;
}

module.exports = {
  MESSAGE_EVENTS,
  normalizeMessagePayload,
  shouldSkipMessageEvent,
  shouldQueueMessageEvent,
  getMessageDedupeKey,
  buildMessageLogSummary,
  formatChatLabel,
  formatMessageContent,
};

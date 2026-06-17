const INSTANCE_STATUS = {
  CREATED: 'CREATED',
  STARTING: 'STARTING',
  WAITING_QR: 'WAITING_QR',
  WAITING_PAIRING_CODE: 'WAITING_PAIRING_CODE',
  CONNECTING: 'CONNECTING',
  CONNECTED: 'CONNECTED',
  DISCONNECTED: 'DISCONNECTED',
  LOGGED_OUT: 'LOGGED_OUT',
  CONFLICT: 'CONFLICT',
  ERROR: 'ERROR',
};

const LOG_LEVEL = {
  INFO: 'INFO',
  WARN: 'WARN',
  ERROR: 'ERROR',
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

const WHATSAPP_EVENTS = [
  'qr',
  'ready',
  'authenticated',
  'auth_failure',
  'loading_screen',
  'disconnected',
  'message',
  'message_create',
  'message_revoke_everyone',
  'message_revoke_me',
  'group_join',
  'group_leave',
  'group_update',
  'contact_changed',
  'change_state',
  'remote_session_saved',
];

const QUEUE_NAMES = {
  INSTANCE_START: 'instance-start',
  INSTANCE_STOP: 'instance-stop',
  INSTANCE_RESTART: 'instance-restart',
  MESSAGE_SEND: 'message-send',
  EVENT_PROCESSING: 'event-processing',
  WEBHOOK_DELIVERY: 'webhook-delivery',
};

const REDIS_KEYS = {
  INSTANCE_STATUS: (id) => `instance:${id}:status`,
  INSTANCE_CACHE: (id) => `instance:${id}:cache`,
  INSTANCE_QR: (id) => `instance:${id}:qr`,
  INSTANCE_PAIRING: (id) => `instance:${id}:pairing`,
  DASHBOARD_STATS: 'dashboard:stats',
};

module.exports = {
  INSTANCE_STATUS,
  LOG_LEVEL,
  SKIP_UI_EVENTS,
  CURATED_LOG_EVENTS,
  WHATSAPP_EVENTS,
  QUEUE_NAMES,
  REDIS_KEYS,
};

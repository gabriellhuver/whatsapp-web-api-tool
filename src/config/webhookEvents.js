const PLATFORM_WEBHOOK_EVENTS = [
  'instance.created',
  'instance.deleted',
  'instance.status',
  'instance.qr',
  'instance.error',
  'instance.started',
  'instance.stopped',
  'instance.logout',
  'message.sent',
];

const WEBHOOK_EVENTS = [
  ...PLATFORM_WEBHOOK_EVENTS,
  'qr',
  'ready',
  'authenticated',
  'auth_failure',
  'disconnected',
  'message',
  'message_create',
  'message_revoke_everyone',
  'message_revoke_me',
  'group_join',
  'group_leave',
  'group_update',
  'contact_changed',
];

module.exports = {
  PLATFORM_WEBHOOK_EVENTS,
  WEBHOOK_EVENTS,
};

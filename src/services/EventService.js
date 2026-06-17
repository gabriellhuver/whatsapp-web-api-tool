const { LOG_LEVEL, CURATED_LOG_EVENTS } = require('../config/constants');
const { summarizeEventPayload } = require('../utils/dashboardLabels');
const {
  MESSAGE_EVENTS,
  getMessageDedupeKey,
  shouldSkipMessageEvent,
} = require('../utils/messageEvents');
const logger = require('../utils/logger');

const MESSAGE_DEDUPE_TTL_MS = 60_000;

class EventService {
  constructor({
    instanceEventRepository,
    instanceLogRepository,
    instanceRepository,
    socketService,
    webhookService,
  }) {
    this.instanceEventRepository = instanceEventRepository;
    this.instanceLogRepository = instanceLogRepository;
    this.instanceRepository = instanceRepository;
    this.socketService = socketService;
    this.webhookService = webhookService;
    this.recentMessageLogs = new Map();
  }

  _pruneMessageDedupe() {
    const now = Date.now();
    for (const [key, ts] of this.recentMessageLogs.entries()) {
      if (now - ts > MESSAGE_DEDUPE_TTL_MS) {
        this.recentMessageLogs.delete(key);
      }
    }
  }

  _claimMessageLogKey(instanceId, payload) {
    const key = getMessageDedupeKey(instanceId, payload);
    if (!key) return true;

    this._pruneMessageDedupe();
    if (this.recentMessageLogs.has(key)) return false;

    this.recentMessageLogs.set(key, Date.now());
    return true;
  }

  _isDuplicateMessageLog(instanceId, event, payload) {
    if (!MESSAGE_EVENTS.has(event)) return false;
    return !this._claimMessageLogKey(instanceId, payload);
  }

  async processEvent(instanceId, event, payload) {
    const skipMessageLog = MESSAGE_EVENTS.has(event) && shouldSkipMessageEvent(payload);
    const duplicateMessage = MESSAGE_EVENTS.has(event)
      && !skipMessageLog
      && this._isDuplicateMessageLog(instanceId, event, payload);

    const eventRecord = await this.instanceEventRepository.create({
      instanceId,
      event,
      payload,
    });

    await this.instanceRepository.updateById(instanceId, {
      lastActivityAt: new Date(),
    });

    const summary = summarizeEventPayload(event, payload);
    let log = null;

    const shouldCreateLog = !CURATED_LOG_EVENTS.includes(event)
      && !skipMessageLog
      && !duplicateMessage;

    if (shouldCreateLog) {
      const logLevel = ['auth_failure', 'disconnected'].includes(event) ? LOG_LEVEL.WARN : LOG_LEVEL.INFO;
      log = await this.instanceLogRepository.create({
        instanceId,
        level: logLevel,
        event,
        message: summary || `Evento: ${event}`,
        metadata: payload,
      });
    }

    const eventPayload = {
      id: eventRecord._id.toString(),
      instanceId: instanceId.toString(),
      event: eventRecord.event,
      createdAt: eventRecord.createdAt,
      summary,
    };

    this.socketService?.emitInstance(instanceId, 'instance:event', eventPayload);

    if (log) {
      this.socketService?.emitInstance(instanceId, 'instance:log', {
        id: log._id.toString(),
        instanceId: instanceId.toString(),
        level: log.level,
        event: log.event,
        message: log.message,
        createdAt: log.createdAt,
      });
    }

    logger.debug('Event processed', { instanceId, event });
    await this.webhookService?.dispatch(instanceId, event, {
      summary,
      payload,
    });
    return eventRecord;
  }

  async getEvents(instanceId, options = {}) {
    return this.instanceEventRepository.findByInstanceId(instanceId, options);
  }

  async getLogs(instanceId, options = {}) {
    return this.instanceLogRepository.findByInstanceId(instanceId, options);
  }

  async deleteByInstanceId(instanceId) {
    await this.instanceEventRepository.deleteByInstanceId(instanceId);
  }
}

module.exports = EventService;

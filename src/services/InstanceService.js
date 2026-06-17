const AppError = require('../utils/AppError');
const { INSTANCE_STATUS, LOG_LEVEL, WHATSAPP_EVENTS, SKIP_UI_EVENTS } = require('../config/constants');
const { getQueues, generateQRCodeImage } = require('../queues');
const {
  getMessageDedupeKey,
  shouldQueueMessageEvent,
} = require('../utils/messageEvents');
const logger = require('../utils/logger');

class InstanceService {
  constructor({
    instanceRepository,
    instanceLogRepository,
    instanceManager,
    cacheService,
    eventService,
    socketService,
    dashboardService,
    webhookService,
  }) {
    this.instanceRepository = instanceRepository;
    this.instanceLogRepository = instanceLogRepository;
    this.instanceManager = instanceManager;
    this.cacheService = cacheService;
    this.eventService = eventService;
    this.socketService = socketService;
    this.dashboardService = dashboardService;
    this.webhookService = webhookService;
  }

  async createInstance(data) {
    const instance = await this.instanceRepository.create({
      name: data.name,
      description: data.description || '',
      autoStart: data.autoStart !== false,
    });

    await this._log(instance._id, LOG_LEVEL.INFO, 'instance_created', `Instance "${instance.name}" created`);
    await this._emitDashboardStats();
    await this._dispatchWebhook(instance._id.toString(), 'instance.created', {
      name: instance.name,
      description: instance.description,
    });

    return instance;
  }

  async listInstances(options = {}) {
    const { status, page, limit } = options;
    const filter = {};
    if (status) filter.status = status;
    const result = await this.instanceRepository.findAll(filter, { page, limit });
    const items = await Promise.all(result.items.map((item) => this._enrichInstanceWithLive(item)));
    return { ...result, items };
  }

  async getInstance(id) {
    const instance = await this.instanceRepository.findById(id);
    if (!instance) throw new AppError('Instance not found', 404);
    return instance;
  }

  async deleteInstance(id) {
    const instance = await this.getInstance(id);
    await this.stopInstanceDirect(id);
    await this.instanceLogRepository.deleteByInstanceId(id);
    if (this.eventService) {
      await this.eventService.deleteByInstanceId(id);
    }
    await this.cacheService.invalidateInstance(id);
    await this.instanceRepository.deleteById(id);
    await this._log(id, LOG_LEVEL.INFO, 'instance_deleted', `Instance "${instance.name}" deleted`);
    this.socketService?.emitGlobal('instance:deleted', { instanceId: id });
    await this._emitDashboardStats();
    await this._dispatchWebhook(id, 'instance.deleted', { instanceId: id });
    return { deleted: true };
  }

  async startInstance(id) {
    await this.getInstance(id);
    const queues = getQueues();
    const job = await queues.instanceStart.add('start', { instanceId: id }, {
      removeOnComplete: true,
      removeOnFail: 50,
    });
    return { jobId: job.id, status: 'queued' };
  }

  async stopInstance(id) {
    await this.getInstance(id);
    const queues = getQueues();
    const job = await queues.instanceStop.add('stop', { instanceId: id }, {
      removeOnComplete: true,
      removeOnFail: 50,
    });
    return { jobId: job.id, status: 'queued' };
  }

  async restartInstance(id) {
    await this.getInstance(id);
    const queues = getQueues();
    const job = await queues.instanceRestart.add('restart', { instanceId: id }, {
      removeOnComplete: true,
      removeOnFail: 50,
    });
    return { jobId: job.id, status: 'queued' };
  }

  async logoutInstance(id) {
    const instance = await this.getInstance(id);
    const provider = this.instanceManager.getProvider(id);

    if (provider) {
      await provider.logout();
      await this.instanceManager.removeProvider(id);
    }

    await this.instanceRepository.updateById(id, {
      status: INSTANCE_STATUS.LOGGED_OUT,
      phoneNumber: null,
      pushName: null,
      profilePicture: null,
      disconnectedAt: new Date(),
    });

    await this.cacheService.invalidateInstance(id);
    await this._log(id, LOG_LEVEL.INFO, 'logout', 'Sessão encerrada');
    this.socketService?.emitInstance(id, 'instance:status', { status: INSTANCE_STATUS.LOGGED_OUT });
    this.socketService?.emitGlobal('instance:updated', { instanceId: id });

    return instance;
  }

  async startInstanceDirect(id) {
    const instance = await this.getInstance(id);
    const instanceId = instance._id.toString();

    await this.instanceRepository.updateById(id, {
      status: INSTANCE_STATUS.STARTING,
      lastActivityAt: new Date(),
    });

    this.socketService?.emitInstance(instanceId, 'instance:status', { status: INSTANCE_STATUS.STARTING });

    const provider = this.instanceManager.createProvider(instanceId);
    this._bindProviderEvents(instanceId, provider);

    try {
      await this.instanceRepository.updateById(id, { status: INSTANCE_STATUS.CONNECTING });
      this.socketService?.emitInstance(instanceId, 'instance:status', { status: INSTANCE_STATUS.CONNECTING });

      await provider.initialize();
      const statusInfo = await provider.getStatus();
      if (statusInfo.status !== INSTANCE_STATUS.CONNECTING) {
        await this._syncInstanceStatus(instanceId, statusInfo);
      }
      await this._log(instanceId, LOG_LEVEL.INFO, 'instance_started', 'Serviço iniciado');
      return await this.getInstance(id);
    } catch (error) {
      await this.instanceRepository.updateById(id, {
        status: INSTANCE_STATUS.ERROR,
        lastError: error.message,
      });
      await this._log(instanceId, LOG_LEVEL.ERROR, 'start_error', error.message);
      this.socketService?.emitInstance(instanceId, 'instance:error', { error: error.message });
      await this._dispatchWebhook(instanceId, 'instance.error', { error: error.message });
      throw error;
    }
  }

  async stopInstanceDirect(id) {
    const instance = await this.getInstance(id);
    const instanceId = instance._id.toString();

    await this.instanceManager.removeProvider(instanceId);
    await this.instanceRepository.updateById(id, {
      status: INSTANCE_STATUS.DISCONNECTED,
      disconnectedAt: new Date(),
    });
    await this.cacheService.invalidateInstance(instanceId);
    await this._log(instanceId, LOG_LEVEL.INFO, 'instance_stopped', 'Serviço parado');
    this.socketService?.emitInstance(instanceId, 'instance:status', { status: INSTANCE_STATUS.DISCONNECTED });
    this.socketService?.emitGlobal('instance:updated', { instanceId });

    return instance;
  }

  async restartInstanceDirect(id) {
    await this.stopInstanceDirect(id);
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return this.startInstanceDirect(id);
  }

  async getQRCode(id) {
    const instance = await this.getInstance(id);
    const instanceId = instance._id.toString();

    const cached = await this.cacheService.getQRCode(instanceId);
    if (cached?.qrImage) {
      return cached;
    }

    const provider = this.instanceManager.getProvider(instanceId);
    if (!provider) {
      if (instance.status === INSTANCE_STATUS.WAITING_QR) {
        throw new AppError('QR Code expirado. Reinicie a instância.', 404);
      }
      throw new AppError('Instance is not running. Start the instance first.', 400);
    }

    const qr = await provider.getQRCode();
    if (!qr) {
      throw new AppError('QR Code not available. Instance may already be connected.', 404);
    }

    const qrImage = await generateQRCodeImage(qr);
    const result = { qr, qrImage, status: provider.status };
    await this.cacheService.setQRCode(instanceId, result);
    return result;
  }

  async getCachedQRCode(id) {
    const instanceId = id.toString();
    return this.cacheService.getQRCode(instanceId);
  }

  async getPairingCode(id, phoneNumber) {
    const instance = await this.getInstance(id);
    const instanceId = instance._id.toString();
    const provider = this.instanceManager.getProvider(instanceId);

    if (!provider) {
      throw new AppError('Instance is not running. Start the instance first.', 400);
    }

    const code = await provider.getPairingCode(phoneNumber);
    const result = { code, phoneNumber, status: provider.status };
    await this.cacheService.setPairingCode(instanceId, result);
    await this.instanceRepository.updateById(id, { status: INSTANCE_STATUS.WAITING_PAIRING_CODE });
    this.socketService?.emitInstance(instanceId, 'instance:pairing_code', result);
    return result;
  }

  async getInstanceStatus(id) {
    const instance = await this.getInstance(id);
    return this._enrichInstanceWithLive(instance);
  }

  async getActiveInstanceStatuses() {
    const providers = this.instanceManager.getAllProviders();
    const statuses = [];

    for (const { instanceId } of providers) {
      const provider = this.instanceManager.getProvider(instanceId);
      if (!provider) continue;
      try {
        const statusInfo = await provider.getStatus();
        statuses.push({ instanceId, ...statusInfo });
      } catch (err) {
        logger.warn('Failed to read live instance status', {
          instanceId,
          error: err.message,
        });
      }
    }

    return statuses;
  }

  async _enrichInstanceWithLive(instance) {
    const json = instance.toJSON ? instance.toJSON() : instance;
    const instanceId = (json.id || json._id).toString();
    const provider = this.instanceManager.getProvider(instanceId);

    if (!provider) {
      return json;
    }

    const liveStatus = await provider.getStatus();
    if (liveStatus.status && liveStatus.status !== json.status) {
      await this._syncInstanceStatus(instanceId, liveStatus);
    }

    return { ...json, ...liveStatus, live: liveStatus };
  }

  async restoreSessions() {
    const orphaned = await this.instanceRepository.findOrphanedInstances();
    for (const instance of orphaned) {
      await this.instanceRepository.updateById(instance._id, {
        status: INSTANCE_STATUS.DISCONNECTED,
        lastError: null,
      });
      logger.info('Recovered orphaned instance', {
        instanceId: instance._id.toString(),
        previousStatus: instance.status,
      });
    }

    const instances = await this.instanceRepository.findAutoStartInstances();
    logger.info(`Restoring ${instances.length} sessions...`);

    for (const instance of instances) {
      try {
        await this.startInstanceDirect(instance._id.toString());
        await new Promise((resolve) => setTimeout(resolve, 5000));
      } catch (err) {
        logger.error('Failed to restore session', {
          instanceId: instance._id.toString(),
          error: err.message,
        });
      }
    }
  }

  _bindProviderEvents(instanceId, provider) {
    if (provider._eventsBound) return;
    provider._eventsBound = true;

    WHATSAPP_EVENTS.forEach((eventName) => {
      provider.on(eventName, async (payload) => {
        try {
          if (eventName === 'qr') {
            const qrImage = await generateQRCodeImage(payload.qr);
            await this.cacheService.setQRCode(instanceId, { qr: payload.qr, qrImage });
            await this.instanceRepository.updateById(instanceId, {
              status: INSTANCE_STATUS.WAITING_QR,
              lastActivityAt: new Date(),
            });
            this.socketService?.emitInstance(instanceId, 'instance:qr', { qr: payload.qr, qrImage });
            this.socketService?.emitInstance(instanceId, 'instance:status', {
              status: INSTANCE_STATUS.WAITING_QR,
            });
            await this._dispatchWebhook(instanceId, 'instance.qr', { qr: payload.qr, qrImage });
          }

          if (eventName === 'ready') {
            const statusInfo = await provider.getStatus();
            await this._syncInstanceStatus(instanceId, {
              ...statusInfo,
              status: INSTANCE_STATUS.CONNECTED,
            });
            await this._log(instanceId, LOG_LEVEL.INFO, 'ready', 'Pronto para enviar e receber mensagens');
          }

          if (eventName === 'disconnected') {
            await this.instanceRepository.updateById(instanceId, {
              status: INSTANCE_STATUS.DISCONNECTED,
              disconnectedAt: new Date(),
            });
            this.socketService?.emitInstance(instanceId, 'instance:status', {
              status: INSTANCE_STATUS.DISCONNECTED,
            });
          }

          if (eventName === 'auth_failure') {
            await this.instanceRepository.updateById(instanceId, {
              status: INSTANCE_STATUS.ERROR,
              lastError: 'Authentication failure',
            });
            await this._log(instanceId, LOG_LEVEL.ERROR, 'auth_failure', 'Falha na autenticação do WhatsApp');
          }

          if (!SKIP_UI_EVENTS.includes(eventName)) {
            const isMessageEvent = eventName === 'message' || eventName === 'message_create';

            if (!isMessageEvent || shouldQueueMessageEvent(eventName, payload)) {
              const dedupeKey = isMessageEvent ? getMessageDedupeKey(instanceId, payload) : null;
              await this._enqueueEvent(instanceId, eventName, payload, dedupeKey);
            }
          }

          this.socketService?.emitInstance(instanceId, `whatsapp:${eventName}`, payload);
        } catch (err) {
          logger.error('Error in provider event handler', {
            instanceId,
            event: eventName,
            error: err.message,
          });
        }
      });
    });
  }

  async _enqueueEvent(instanceId, eventName, payload, dedupeKey = null) {
    const queues = getQueues();
    const jobOptions = {
      removeOnComplete: true,
      removeOnFail: 100,
    };

    if (dedupeKey) {
      jobOptions.jobId = `evt:${dedupeKey}`;
    }

    await queues.eventProcessing.add(
      'process',
      { instanceId, event: eventName, payload },
      jobOptions
    );
  }

  async _syncInstanceStatus(instanceId, statusInfo) {
    const update = {
      status: statusInfo.status,
      phoneNumber: statusInfo.phoneNumber,
      pushName: statusInfo.pushName,
      profilePicture: statusInfo.profilePicture,
      platform: statusInfo.platform,
      deviceInfo: statusInfo.deviceInfo,
      battery: statusInfo.battery,
      uptime: statusInfo.uptime,
      lastActivityAt: new Date(),
    };

    if (statusInfo.status === INSTANCE_STATUS.CONNECTED) {
      update.connectedAt = statusInfo.connectedAt || new Date();
    }

    await this.instanceRepository.updateById(instanceId, update);
    await this.cacheService.setInstanceStatus(instanceId, statusInfo.status);
    await this.cacheService.setInstanceCache(instanceId, statusInfo);
    this.socketService?.emitInstance(instanceId, 'instance:status', statusInfo);
    this.socketService?.emitGlobal('instance:updated', {
      instanceId,
      status: statusInfo.status,
      phoneNumber: statusInfo.phoneNumber,
      pushName: statusInfo.pushName,
      platform: statusInfo.platform,
    });
    await this._emitDashboardStats();
    await this._dispatchWebhook(instanceId, 'instance.status', statusInfo);
  }

  async _dispatchWebhook(instanceId, event, data) {
    await this.webhookService?.dispatch(instanceId?.toString(), event, data);
  }

  async _emitDashboardStats() {
    if (!this.dashboardService) return;
    const stats = await this.dashboardService.getStats();
    this.socketService?.emitToRoom('dashboard', 'dashboard:stats', stats);
  }

  async _log(instanceId, level, event, message, metadata = null) {
    const log = await this.instanceLogRepository.create({
      instanceId,
      level,
      event,
      message,
      metadata,
    });
    this.socketService?.emitInstance(instanceId.toString(), 'instance:log', {
      id: log._id.toString(),
      instanceId: instanceId.toString(),
      level: log.level,
      event: log.event,
      message: log.message,
      createdAt: log.createdAt,
    });

    const webhookEventMap = {
      instance_started: 'instance.started',
      instance_stopped: 'instance.stopped',
      logout: 'instance.logout',
    };
    if (webhookEventMap[event]) {
      await this._dispatchWebhook(instanceId, webhookEventMap[event], { message, metadata });
    }

    return log;
  }
}

module.exports = InstanceService;

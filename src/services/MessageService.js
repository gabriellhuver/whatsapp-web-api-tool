const AppError = require('../utils/AppError');
const { getQueues } = require('../queues');

class MessageService {
  constructor({
    instanceManager,
    instanceRepository,
    instanceLogRepository,
    socketService,
    webhookService,
  }) {
    this.instanceManager = instanceManager;
    this.instanceRepository = instanceRepository;
    this.instanceLogRepository = instanceLogRepository;
    this.socketService = socketService;
    this.webhookService = webhookService;
  }

  _getProvider(instanceId) {
    const provider = this.instanceManager.getProvider(instanceId);
    if (!provider) {
      throw new AppError('Instance is not running', 400);
    }
    return provider;
  }

  async sendMessage(instanceId, to, message) {
    await this.instanceRepository.findById(instanceId);
    const queues = getQueues();
    const job = await queues.messageSend.add(
      'send',
      { instanceId, to, message },
      { removeOnComplete: true, removeOnFail: 50 }
    );
    return { jobId: job.id, status: 'queued' };
  }

  async sendMessageDirect(instanceId, to, message) {
    const provider = this._getProvider(instanceId);
    const result = await provider.sendMessage(to, message);

    await this.instanceRepository.updateById(instanceId, { lastActivityAt: new Date() });
    await this.instanceLogRepository.create({
      instanceId,
      level: 'INFO',
      event: 'message_sent',
      message: `Message sent to ${to}`,
      metadata: result,
    });

    this.socketService?.emitInstance(instanceId, 'message:sent', result);
    await this.webhookService?.dispatch(instanceId, 'message.sent', result);
    return result;
  }

  async sendMedia(instanceId, to, media, options = {}) {
    const provider = this._getProvider(instanceId);
    const result = await provider.sendMedia(to, media, options);

    await this.instanceRepository.updateById(instanceId, { lastActivityAt: new Date() });
    await this.instanceLogRepository.create({
      instanceId,
      level: 'INFO',
      event: 'media_sent',
      message: `Media sent to ${to}`,
      metadata: result,
    });

    this.socketService?.emitInstance(instanceId, 'media:sent', result);
    return result;
  }
}

module.exports = MessageService;

const { Worker } = require('bullmq');
const { QUEUE_NAMES } = require('../config/constants');
const { getConnection } = require('../queues');
const logger = require('../utils/logger');

function initializeWorkers(services) {
  const connection = getConnection();
  const workers = [];

  const instanceStartWorker = new Worker(
    QUEUE_NAMES.INSTANCE_START,
    async (job) => {
      const { instanceId } = job.data;
      logger.info('Processing instance start job', { instanceId });
      await services.instanceService.startInstanceDirect(instanceId);
    },
    { connection, concurrency: 3 }
  );

  const instanceStopWorker = new Worker(
    QUEUE_NAMES.INSTANCE_STOP,
    async (job) => {
      const { instanceId } = job.data;
      logger.info('Processing instance stop job', { instanceId });
      await services.instanceService.stopInstanceDirect(instanceId);
    },
    { connection, concurrency: 3 }
  );

  const instanceRestartWorker = new Worker(
    QUEUE_NAMES.INSTANCE_RESTART,
    async (job) => {
      const { instanceId } = job.data;
      logger.info('Processing instance restart job', { instanceId });
      await services.instanceService.restartInstanceDirect(instanceId);
    },
    { connection, concurrency: 2 }
  );

  const messageSendWorker = new Worker(
    QUEUE_NAMES.MESSAGE_SEND,
    async (job) => {
      const { instanceId, to, message } = job.data;
      logger.info('Processing message send job', { instanceId, to });
      return services.messageService.sendMessageDirect(instanceId, to, message);
    },
    { connection, concurrency: 10 }
  );

  const eventProcessingWorker = new Worker(
    QUEUE_NAMES.EVENT_PROCESSING,
    async (job) => {
      const { instanceId, event, payload } = job.data;
      await services.eventService.processEvent(instanceId, event, payload);
    },
    { connection, concurrency: 20 }
  );

  const webhookDeliveryWorker = new Worker(
    QUEUE_NAMES.WEBHOOK_DELIVERY,
    async (job) => {
      return services.webhookService.deliverWebhook(job.data);
    },
    { connection, concurrency: 10 }
  );

  workers.push(
    instanceStartWorker,
    instanceStopWorker,
    instanceRestartWorker,
    messageSendWorker,
    eventProcessingWorker,
    webhookDeliveryWorker
  );

  workers.forEach((worker) => {
    worker.on('failed', (job, err) => {
      logger.error('Worker job failed', {
        queue: worker.name,
        jobId: job?.id,
        error: err.message,
      });

      if (worker.name === QUEUE_NAMES.WEBHOOK_DELIVERY && job?.data?.webhookId) {
        services.webhookService
          .recordDeliveryFailure(job.data.webhookId, err.message)
          .catch(() => {});
      }
    });
  });

  logger.info('BullMQ workers initialized');
  return workers;
}

module.exports = { initializeWorkers };

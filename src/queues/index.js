const QRCode = require('qrcode');
const { getRedisClient, createRedisClient } = require('../config/redis');
const { QUEUE_NAMES } = require('../config/constants');
const logger = require('../utils/logger');

let queues = null;

function getConnection() {
  return createRedisClient();
}

function initializeQueues() {
  if (queues) return queues;

  const { Queue } = require('bullmq');
  const connection = getConnection();

  queues = {
    instanceStart: new Queue(QUEUE_NAMES.INSTANCE_START, { connection }),
    instanceStop: new Queue(QUEUE_NAMES.INSTANCE_STOP, { connection }),
    instanceRestart: new Queue(QUEUE_NAMES.INSTANCE_RESTART, { connection }),
    messageSend: new Queue(QUEUE_NAMES.MESSAGE_SEND, { connection }),
    eventProcessing: new Queue(QUEUE_NAMES.EVENT_PROCESSING, { connection }),
    webhookDelivery: new Queue(QUEUE_NAMES.WEBHOOK_DELIVERY, { connection }),
  };

  logger.info('BullMQ queues initialized');
  return queues;
}

function getQueues() {
  if (!queues) {
    return initializeQueues();
  }
  return queues;
}

async function closeQueues() {
  if (queues) {
    await Promise.all(Object.values(queues).map((q) => q.close()));
    queues = null;
  }
}

async function generateQRCodeImage(qrString) {
  return QRCode.toDataURL(qrString, { width: 300, margin: 2 });
}

module.exports = {
  getConnection,
  initializeQueues,
  getQueues,
  closeQueues,
  generateQRCodeImage,
  getRedisClient,
};

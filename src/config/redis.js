const Redis = require('ioredis');
const config = require('./index');
const logger = require('../utils/logger');

let redisClient = null;

function createRedisClient() {
  const client = new Redis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password || undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
  });

  client.on('connect', () => logger.info('Redis connected'));
  client.on('error', (err) => logger.error('Redis error', { error: err.message }));

  return client;
}

async function connectRedis() {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  if (redisClient.status !== 'ready' && redisClient.status !== 'connecting') {
    await redisClient.connect();
  }
  return redisClient;
}

function getRedisClient() {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  return redisClient;
}

async function disconnectRedis() {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}

function getRedisStatus() {
  if (!redisClient) return 'DOWN';
  return redisClient.status === 'ready' ? 'UP' : 'DOWN';
}

module.exports = {
  connectRedis,
  getRedisClient,
  disconnectRedis,
  getRedisStatus,
  createRedisClient,
};

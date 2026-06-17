const { getRedisClient } = require('../config/redis');
const { REDIS_KEYS } = require('../config/constants');

class CacheService {
  constructor() {
    this.redis = null;
    this.defaultTTL = 300;
  }

  _getRedis() {
    if (!this.redis) {
      this.redis = getRedisClient();
    }
    return this.redis;
  }

  async set(key, value, ttl = this.defaultTTL) {
    const serialized = JSON.stringify(value);
    if (ttl) {
      await this._getRedis().setex(key, ttl, serialized);
    } else {
      await this._getRedis().set(key, serialized);
    }
  }

  async get(key) {
    const data = await this._getRedis().get(key);
    return data ? JSON.parse(data) : null;
  }

  async del(key) {
    await this._getRedis().del(key);
  }

  async setInstanceStatus(instanceId, status) {
    await this.set(REDIS_KEYS.INSTANCE_STATUS(instanceId), status, 3600);
  }

  async getInstanceStatus(instanceId) {
    return this.get(REDIS_KEYS.INSTANCE_STATUS(instanceId));
  }

  async setInstanceCache(instanceId, data) {
    await this.set(REDIS_KEYS.INSTANCE_CACHE(instanceId), data, 300);
  }

  async getInstanceCache(instanceId) {
    return this.get(REDIS_KEYS.INSTANCE_CACHE(instanceId));
  }

  async setQRCode(instanceId, qr) {
    await this.set(REDIS_KEYS.INSTANCE_QR(instanceId), qr, 300);
  }

  async getQRCode(instanceId) {
    return this.get(REDIS_KEYS.INSTANCE_QR(instanceId));
  }

  async setPairingCode(instanceId, code) {
    await this.set(REDIS_KEYS.INSTANCE_PAIRING(instanceId), { code, updatedAt: new Date().toISOString() }, 300);
  }

  async getPairingCode(instanceId) {
    return this.get(REDIS_KEYS.INSTANCE_PAIRING(instanceId));
  }

  async invalidateInstance(instanceId) {
    await Promise.all([
      this.del(REDIS_KEYS.INSTANCE_STATUS(instanceId)),
      this.del(REDIS_KEYS.INSTANCE_CACHE(instanceId)),
      this.del(REDIS_KEYS.INSTANCE_QR(instanceId)),
      this.del(REDIS_KEYS.INSTANCE_PAIRING(instanceId)),
    ]);
  }
}

module.exports = CacheService;

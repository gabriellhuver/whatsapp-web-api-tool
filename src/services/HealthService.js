const { getDatabaseStatus } = require('../config/database');
const { getRedisStatus } = require('../config/redis');
const { INSTANCE_STATUS } = require('../config/constants');

class HealthService {
  constructor({ instanceRepository, instanceManager }) {
    this.instanceRepository = instanceRepository;
    this.instanceManager = instanceManager;
  }

  async getHealth() {
    const mongodb = getDatabaseStatus();
    const redis = getRedisStatus();

    let connected = 0;
    let disconnected = 0;

    try {
      connected = await this.instanceRepository.countByStatus(INSTANCE_STATUS.CONNECTED);
      const total = await this.instanceRepository.countAll();
      disconnected = total - connected;
    } catch {
      connected = this.instanceManager.getConnectedCount();
      disconnected = this.instanceManager.getDisconnectedCount();
    }

    const isHealthy = mongodb === 'UP' && redis === 'UP';

    return {
      status: isHealthy ? 'UP' : 'DEGRADED',
      mongodb,
      redis,
      instances: {
        connected,
        disconnected,
      },
    };
  }
}

module.exports = HealthService;

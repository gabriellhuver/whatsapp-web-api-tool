const { INSTANCE_STATUS } = require('../config/constants');

class DashboardService {
  constructor({ instanceRepository, instanceLogRepository }) {
    this.instanceRepository = instanceRepository;
    this.instanceLogRepository = instanceLogRepository;
  }

  async getStats() {
    const [total, statusCounts, messagesToday] = await Promise.all([
      this.instanceRepository.countAll(),
      this.instanceRepository.getStatusCounts(),
      this.instanceLogRepository.countTodayMessages(),
    ]);

    return {
      totalInstances: total,
      connected: statusCounts[INSTANCE_STATUS.CONNECTED] || 0,
      disconnected:
        (statusCounts[INSTANCE_STATUS.DISCONNECTED] || 0) +
        (statusCounts[INSTANCE_STATUS.CREATED] || 0),
      errors: statusCounts[INSTANCE_STATUS.ERROR] || 0,
      messagesToday,
      statusCounts,
    };
  }

  async getRecentInstances(limit = 20) {
    const result = await this.instanceRepository.findAll({}, { limit, sort: { updatedAt: -1 } });
    return result.items;
  }
}

module.exports = DashboardService;

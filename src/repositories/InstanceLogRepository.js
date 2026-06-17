const InstanceLog = require('../models/InstanceLog');

class InstanceLogRepository {
  async create(data) {
    return InstanceLog.create(data);
  }

  async findByInstanceId(instanceId, options = {}) {
    const { page = 1, limit = 100, level = null } = options;
    const skip = (page - 1) * limit;
    const filter = { instanceId };
    if (level) filter.level = level;

    const [items, total] = await Promise.all([
      InstanceLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      InstanceLog.countDocuments(filter),
    ]);

    return { items, total, page, limit };
  }

  async deleteByInstanceId(instanceId) {
    return InstanceLog.deleteMany({ instanceId });
  }

  async countTodayMessages() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    return InstanceLog.countDocuments({
      event: { $in: ['message', 'message_create'] },
      createdAt: { $gte: startOfDay },
    });
  }
}

module.exports = InstanceLogRepository;

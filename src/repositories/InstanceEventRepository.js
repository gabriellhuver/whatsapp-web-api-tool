const InstanceEvent = require('../models/InstanceEvent');

class InstanceEventRepository {
  async create(data) {
    return InstanceEvent.create(data);
  }

  async findByInstanceId(instanceId, options = {}) {
    const { page = 1, limit = 50, event = null } = options;
    const skip = (page - 1) * limit;
    const filter = { instanceId };
    if (event) filter.event = event;

    const [items, total] = await Promise.all([
      InstanceEvent.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      InstanceEvent.countDocuments(filter),
    ]);

    return { items, total, page, limit };
  }

  async deleteByInstanceId(instanceId) {
    return InstanceEvent.deleteMany({ instanceId });
  }
}

module.exports = InstanceEventRepository;

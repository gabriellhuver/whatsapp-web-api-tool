const Webhook = require('../models/Webhook');

class WebhookRepository {
  async create(data) {
    return Webhook.create(data);
  }

  async findAll(options = {}) {
    const { page = 1, limit = 50 } = options;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Webhook.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('instanceId', 'name'),
      Webhook.countDocuments(),
    ]);

    return { items, total, page, limit };
  }

  async findById(id) {
    return Webhook.findById(id);
  }

  async findMatching(instanceId, event) {
    const instanceFilter = {
      $or: [{ instanceId: null }, { instanceId }],
    };

    return Webhook.find({
      isActive: true,
      events: event,
      ...instanceFilter,
    });
  }

  async updateById(id, data) {
    return Webhook.findByIdAndUpdate(id, data, { new: true });
  }

  async deleteById(id) {
    return Webhook.findByIdAndDelete(id);
  }
}

module.exports = WebhookRepository;

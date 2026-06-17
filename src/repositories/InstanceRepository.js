const Instance = require('../models/Instance');

class InstanceRepository {
  async create(data) {
    return Instance.create(data);
  }

  async findById(id) {
    return Instance.findById(id);
  }

  async findAll(filter = {}, options = {}) {
    const { page = 1, limit = 50, sort = { createdAt: -1 } } = options;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Instance.find(filter).sort(sort).skip(skip).limit(limit),
      Instance.countDocuments(filter),
    ]);

    return { items, total, page, limit };
  }

  async updateById(id, data) {
    return Instance.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  async deleteById(id) {
    return Instance.findByIdAndDelete(id);
  }

  async countByStatus(status) {
    return Instance.countDocuments({ status });
  }

  async countAll() {
    return Instance.countDocuments();
  }

  async findAutoStartInstances() {
    return Instance.find({
      autoStart: true,
      status: {
        $in: [
          'CONNECTED',
          'DISCONNECTED',
          'CREATED',
          'ERROR',
          'STARTING',
          'CONNECTING',
          'WAITING_QR',
          'WAITING_PAIRING_CODE',
        ],
      },
    });
  }

  async findOrphanedInstances() {
    return Instance.find({
      status: {
        $in: ['STARTING', 'CONNECTING', 'WAITING_QR', 'WAITING_PAIRING_CODE'],
      },
    });
  }

  async getStatusCounts() {
    const result = await Instance.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    return result.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});
  }
}

module.exports = InstanceRepository;

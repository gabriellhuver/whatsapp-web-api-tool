const ApiKey = require('../models/ApiKey');

class ApiKeyRepository {
  async create(data) {
    return ApiKey.create(data);
  }

  async findAll(options = {}) {
    const { page = 1, limit = 50 } = options;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      ApiKey.find().sort({ createdAt: -1 }).skip(skip).limit(limit).populate('createdBy', 'name email'),
      ApiKey.countDocuments(),
    ]);

    return { items, total, page, limit };
  }

  async findById(id) {
    return ApiKey.findById(id);
  }

  async findActiveByPrefix(keyPrefix) {
    return ApiKey.find({ keyPrefix, isActive: true });
  }

  async updateById(id, data) {
    return ApiKey.findByIdAndUpdate(id, data, { new: true });
  }

  async deleteById(id) {
    return ApiKey.findByIdAndDelete(id);
  }

  async countActive() {
    return ApiKey.countDocuments({ isActive: true });
  }
}

module.exports = ApiKeyRepository;

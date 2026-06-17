const AppError = require('../utils/AppError');

class ProfileService {
  constructor({ instanceManager, instanceRepository }) {
    this.instanceManager = instanceManager;
    this.instanceRepository = instanceRepository;
  }

  async getProfile(instanceId) {
    await this.instanceRepository.findById(instanceId);
    const provider = this.instanceManager.getProvider(instanceId);
    if (!provider) {
      throw new AppError('Instance is not running or not connected', 400);
    }
    return provider.getProfile();
  }
}

module.exports = ProfileService;

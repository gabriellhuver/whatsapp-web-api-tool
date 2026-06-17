const WhatsappWebJsProvider = require('./providers/WhatsappWebJsProvider');
const logger = require('../utils/logger');

class InstanceManager {
  constructor() {
    this.providers = new Map();
  }

  createProvider(instanceId, providerType = 'whatsapp-web.js') {
    if (this.providers.has(instanceId)) {
      return this.providers.get(instanceId);
    }

    let provider;
    switch (providerType) {
      case 'whatsapp-web.js':
      default:
        provider = new WhatsappWebJsProvider(instanceId);
    }

    this.providers.set(instanceId, provider);
    return provider;
  }

  getProvider(instanceId) {
    return this.providers.get(instanceId) || null;
  }

  hasProvider(instanceId) {
    return this.providers.has(instanceId);
  }

  async removeProvider(instanceId) {
    const provider = this.providers.get(instanceId);
    if (provider) {
      try {
        await provider.destroy();
      } catch (err) {
        logger.warn('Error removing provider', { instanceId, error: err.message });
      }
      this.providers.delete(instanceId);
    }
  }

  getAllProviders() {
    return Array.from(this.providers.entries()).map(([id, provider]) => ({
      instanceId: id,
      status: provider.status,
    }));
  }

  getConnectedCount() {
    return Array.from(this.providers.values()).filter((p) => p.status === 'CONNECTED').length;
  }

  getDisconnectedCount() {
    return Array.from(this.providers.values()).filter((p) => p.status !== 'CONNECTED').length;
  }
}

module.exports = InstanceManager;

/**
 * Abstract WhatsApp Provider interface.
 * All WhatsApp operations must go through this layer.
 */
class WhatsappProvider {
  constructor(instanceId) {
    if (new.target === WhatsappProvider) {
      throw new Error('WhatsappProvider is abstract and cannot be instantiated directly');
    }
    this.instanceId = instanceId;
    this.status = 'CREATED';
    this.eventHandlers = new Map();
    this._eventsBound = false;
  }

  on(event, handler) {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event).push(handler);
  }

  emit(event, data) {
    const handlers = this.eventHandlers.get(event) || [];
    handlers.forEach((handler) => handler(data));
  }

  async initialize() {
    throw new Error('Method initialize() must be implemented');
  }

  async destroy() {
    throw new Error('Method destroy() must be implemented');
  }

  async logout() {
    throw new Error('Method logout() must be implemented');
  }

  async getQRCode() {
    throw new Error('Method getQRCode() must be implemented');
  }

  async getPairingCode() {
    throw new Error('Method getPairingCode() must be implemented');
  }

  async getStatus() {
    throw new Error('Method getStatus() must be implemented');
  }

  async sendMessage(to, message) {
    throw new Error('Method sendMessage() must be implemented');
  }

  async sendMedia(to, media, options = {}) {
    throw new Error('Method sendMedia() must be implemented');
  }

  async getChats() {
    throw new Error('Method getChats() must be implemented');
  }

  async getChat(chatId) {
    throw new Error('Method getChat() must be implemented');
  }

  async getContacts() {
    throw new Error('Method getContacts() must be implemented');
  }

  async getGroups() {
    throw new Error('Method getGroups() must be implemented');
  }

  async getProfile() {
    throw new Error('Method getProfile() must be implemented');
  }
}

module.exports = WhatsappProvider;

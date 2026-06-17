const AppError = require('../utils/AppError');

class ChatService {
  constructor({ instanceManager, instanceRepository }) {
    this.instanceManager = instanceManager;
    this.instanceRepository = instanceRepository;
  }

  _getProvider(instanceId) {
    const provider = this.instanceManager.getProvider(instanceId);
    if (!provider) {
      throw new AppError('Instance is not running or not connected', 400);
    }
    return provider;
  }

  async listChats(instanceId) {
    await this.instanceRepository.findById(instanceId);
    const provider = this._getProvider(instanceId);
    return provider.getChats();
  }

  async getChat(instanceId, chatId) {
    await this.instanceRepository.findById(instanceId);
    const provider = this._getProvider(instanceId);
    const chat = await provider.getChat(chatId);
    if (!chat) throw new AppError('Chat not found', 404);
    return chat;
  }

  async listContacts(instanceId) {
    await this.instanceRepository.findById(instanceId);
    const provider = this._getProvider(instanceId);
    return provider.getContacts();
  }

  async listGroups(instanceId) {
    await this.instanceRepository.findById(instanceId);
    const provider = this._getProvider(instanceId);
    return provider.getGroups();
  }
}

module.exports = ChatService;

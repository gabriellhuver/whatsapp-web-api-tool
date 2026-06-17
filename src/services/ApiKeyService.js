const crypto = require('crypto');
const config = require('../config');
const AppError = require('../utils/AppError');
const { isValidEnvApiKey } = require('../utils/apiKey');

const API_KEY_USER = {
  sub: 'api-key',
  role: 'api_key',
  email: 'api-key@system',
};

class ApiKeyService {
  constructor({ apiKeyRepository }) {
    this.apiKeyRepository = apiKeyRepository;
  }

  generatePlainKey() {
    const secret = crypto.randomBytes(24).toString('hex');
    return `wp_${secret}`;
  }

  hashKey(plainKey) {
    return crypto.createHash('sha256').update(plainKey).digest('hex');
  }

  getKeyPrefix(plainKey) {
    return plainKey.slice(0, 11);
  }

  async createKey({ name, expiresAt }, createdBy = null) {
    const plainKey = this.generatePlainKey();

    const record = await this.apiKeyRepository.create({
      name,
      keyPrefix: this.getKeyPrefix(plainKey),
      keyHash: this.hashKey(plainKey),
      createdBy,
      expiresAt: expiresAt || null,
    });

    return {
      ...record.toJSON(),
      key: plainKey,
    };
  }

  async listKeys(options = {}) {
    return this.apiKeyRepository.findAll(options);
  }

  async deleteKey(id) {
    const record = await this.apiKeyRepository.findById(id);
    if (!record) throw new AppError('API key not found', 404);
    await this.apiKeyRepository.deleteById(id);
    return { deleted: true };
  }

  async revokeKey(id) {
    const record = await this.apiKeyRepository.findById(id);
    if (!record) throw new AppError('API key not found', 404);
    return this.apiKeyRepository.updateById(id, { isActive: false });
  }

  async validateKey(plainKey) {
    if (!plainKey) return null;

    if (config.apiKey && isValidEnvApiKey(plainKey)) {
      return { ...API_KEY_USER };
    }

    if (!plainKey.startsWith('wp_')) {
      if (config.apiKey && isValidEnvApiKey(plainKey)) {
        return { ...API_KEY_USER };
      }
      return false;
    }

    const keyPrefix = this.getKeyPrefix(plainKey);
    const hash = this.hashKey(plainKey);
    const candidates = await this.apiKeyRepository.findActiveByPrefix(keyPrefix);

    const match = candidates.find((item) => item.keyHash === hash);
    if (!match) {
      return false;
    }

    if (match.expiresAt && match.expiresAt < new Date()) {
      return false;
    }

    await this.apiKeyRepository.updateById(match._id, { lastUsedAt: new Date() });

    return {
      sub: match._id.toString(),
      role: 'api_key',
      email: 'api-key@system',
      apiKeyName: match.name,
    };
  }

  async assertMcpAccess() {
    const envKey = process.env.API_KEY?.trim();
    const activeCount = await this.apiKeyRepository.countActive();
    const envConfigured = !!config.apiKey;

    if (!envKey) {
      if (activeCount > 0 || envConfigured) {
        throw new Error(
          'MCP access denied: set API_KEY in environment (create one in Dashboard → API Keys)',
        );
      }
      return;
    }

    const user = await this.validateKey(envKey);
    if (!user) {
      throw new Error('MCP access denied: invalid API_KEY');
    }
  }
}

module.exports = ApiKeyService;

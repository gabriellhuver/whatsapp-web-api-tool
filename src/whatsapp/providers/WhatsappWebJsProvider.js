const path = require('path');
const fs = require('fs');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const WhatsappProvider = require('./WhatsappProvider');
const config = require('../../config');
const { INSTANCE_STATUS, WHATSAPP_EVENTS } = require('../../config/constants');
const logger = require('../../utils/logger');

class WhatsappWebJsProvider extends WhatsappProvider {
  constructor(instanceId) {
    super(instanceId);
    this.client = null;
    this.qrCode = null;
    this.pairingCode = null;
    this.connectedAt = null;
    this.isInitializing = false;
    this.sessionPath = path.join(config.sessions.path, instanceId);
  }

  _ensureSessionDir() {
    if (!fs.existsSync(this.sessionPath)) {
      fs.mkdirSync(this.sessionPath, { recursive: true });
    }
  }

  _clearStaleBrowserLocks() {
    const browserDataDir = path.join(config.sessions.path, `session-${this.instanceId}`);
    const lockFiles = ['SingletonLock', 'SingletonSocket', 'SingletonCookie', 'lockfile'];

    for (const lockFile of lockFiles) {
      const lockPath = path.join(browserDataDir, lockFile);
      if (!fs.existsSync(lockPath)) continue;

      try {
        fs.unlinkSync(lockPath);
        logger.info('Removed stale browser lock', { instanceId: this.instanceId, lockFile });
      } catch (err) {
        logger.warn('Failed to remove browser lock', {
          instanceId: this.instanceId,
          lockFile,
          error: err.message,
        });
      }
    }
  }

  _buildPuppeteerOptions() {
    const args = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-background-networking',
    ];

    if (process.platform === 'darwin') {
      args.push('--disable-features=IsolateOrigins,site-per-process');
    }

    const options = {
      headless: config.puppeteer.headless,
      args,
    };

    if (config.puppeteer.executablePath) {
      options.executablePath = config.puppeteer.executablePath;
    }

    return options;
  }

  _createClient() {
    this._ensureSessionDir();

    return new Client({
      authStrategy: new LocalAuth({
        clientId: this.instanceId,
        dataPath: config.sessions.path,
      }),
      puppeteer: {
        ...this._buildPuppeteerOptions(),
        timeout: 120000,
      },
      qrMaxRetries: 5,
    });
  }

  _registerEventListeners() {
    if (this._clientListenersBound) return;
    this._clientListenersBound = true;

    WHATSAPP_EVENTS.forEach((eventName) => {
      this.client.on(eventName, async (...args) => {
        try {
          const payload = this._serializeEventPayload(eventName, args);
          this.emit(eventName, payload);

          if (eventName === 'qr') {
            this.qrCode = args[0];
            this.status = INSTANCE_STATUS.WAITING_QR;
          }

          if (eventName === 'ready') {
            this.status = INSTANCE_STATUS.CONNECTED;
            this.connectedAt = new Date();
            this.qrCode = null;
            this.pairingCode = null;
          }

          if (eventName === 'authenticated') {
            if (this.status !== INSTANCE_STATUS.CONNECTED) {
              this.status = INSTANCE_STATUS.CONNECTING;
            }
          }

          if (eventName === 'auth_failure') {
            this.status = INSTANCE_STATUS.ERROR;
          }

          if (eventName === 'disconnected') {
            this.status = INSTANCE_STATUS.DISCONNECTED;
          }
        } catch (err) {
          logger.error('Error handling WhatsApp event', {
            instanceId: this.instanceId,
            event: eventName,
            error: err.message,
          });
        }
      });
    });
  }

  _serializeEventPayload(eventName, args) {
    const safeSerialize = (obj, depth = 0) => {
      if (depth > 3) return '[Max Depth]';
      if (obj === null || obj === undefined) return obj;
      if (typeof obj !== 'object') return obj;
      if (obj instanceof Date) return obj.toISOString();
      if (Buffer.isBuffer(obj)) return '[Buffer]';
      if (Array.isArray(obj)) return obj.map((item) => safeSerialize(item, depth + 1));

      const result = {};
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'function') continue;
        try {
          result[key] = safeSerialize(value, depth + 1);
        } catch {
          result[key] = '[Unserializable]';
        }
      }
      return result;
    };

    if (eventName === 'qr') {
      return { qr: args[0] };
    }

    if (eventName === 'message' || eventName === 'message_create') {
      const msg = args[0];
      if (!msg) return {};
      return {
        id: msg.id?._serialized,
        from: msg.from,
        to: msg.to,
        body: msg.body,
        type: msg.type,
        timestamp: msg.timestamp,
        fromMe: msg.fromMe,
        hasMedia: msg.hasMedia,
      };
    }

    return args.map((arg) => safeSerialize(arg));
  }

  async initialize() {
    if (this.isInitializing) {
      throw new Error('Instance is already initializing');
    }

    if (this.client) {
      return this.getStatus();
    }

    this.isInitializing = true;
    this.status = INSTANCE_STATUS.STARTING;

    try {
      this._clearStaleBrowserLocks();
      this.client = this._createClient();
      this._registerEventListeners();
      this.status = INSTANCE_STATUS.CONNECTING;
      await this.client.initialize();
      return this.getStatus();
    } catch (error) {
      this.status = INSTANCE_STATUS.ERROR;
      throw error;
    } finally {
      this.isInitializing = false;
    }
  }

  async destroy() {
    if (this.client) {
      try {
        await this.client.destroy();
      } catch (err) {
        logger.warn('Error destroying client', { instanceId: this.instanceId, error: err.message });
      }
      this.client = null;
    }
    this._clientListenersBound = false;
    this.status = INSTANCE_STATUS.DISCONNECTED;
    this.qrCode = null;
    this.pairingCode = null;
    this.connectedAt = null;
  }

  async logout() {
    if (this.client) {
      try {
        await this.client.logout();
      } catch (err) {
        logger.warn('Error during logout', { instanceId: this.instanceId, error: err.message });
      }
      await this.destroy();
    }
    this.status = INSTANCE_STATUS.LOGGED_OUT;
  }

  async getQRCode() {
    if (!this.client) {
      throw new Error('Instance not started');
    }
    return this.qrCode;
  }

  async getPairingCode(phoneNumber) {
    if (!this.client) {
      throw new Error('Instance not started');
    }

    if (typeof this.client.requestPairingCode === 'function') {
      this.status = INSTANCE_STATUS.WAITING_PAIRING_CODE;
      this.pairingCode = await this.client.requestPairingCode(phoneNumber);
      return this.pairingCode;
    }

    throw new Error('Pairing code not supported in this version');
  }

  async getStatus() {
    let phoneNumber = null;
    let pushName = null;
    let profilePicture = null;
    let platform = null;
    let deviceInfo = null;
    let battery = null;

    if (this.client && this.status === INSTANCE_STATUS.CONNECTED) {
      try {
        const info = this.client.info;
        if (info) {
          phoneNumber = info.wid?.user || null;
          pushName = info.pushname || null;
          platform = info.platform || null;
        }

        if (this.client.pupPage) {
          try {
            deviceInfo = await this.client.pupPage.evaluate(() => ({
              userAgent: navigator.userAgent,
            }));
          } catch {
            // ignore
          }
        }

        try {
          const contact = await this.client.getContactById(this.client.info.wid._serialized);
          if (contact) {
            profilePicture = await contact.getProfilePicUrl().catch(() => null);
          }
        } catch {
          // ignore
        }
      } catch (err) {
        logger.debug('Error getting status info', { instanceId: this.instanceId, error: err.message });
      }
    }

    const uptime = this.connectedAt
      ? Math.floor((Date.now() - this.connectedAt.getTime()) / 1000)
      : 0;

    return {
      status: this.status,
      phoneNumber,
      pushName,
      profilePicture,
      platform,
      deviceInfo,
      battery,
      uptime,
      qrAvailable: !!this.qrCode,
      pairingCodeAvailable: !!this.pairingCode,
      connectedAt: this.connectedAt,
    };
  }

  _ensureConnected() {
    if (!this.client || this.status !== INSTANCE_STATUS.CONNECTED) {
      throw new Error('Instance is not connected');
    }
  }

  async sendMessage(to, message) {
    this._ensureConnected();
    const chatId = to.includes('@') ? to : `${to.replace(/\D/g, '')}@c.us`;
    const result = await this.client.sendMessage(chatId, message);
    return {
      id: result.id?._serialized,
      to: chatId,
      body: message,
      timestamp: result.timestamp,
    };
  }

  async sendMedia(to, media, options = {}) {
    this._ensureConnected();
    const chatId = to.includes('@') ? to : `${to.replace(/\D/g, '')}@c.us`;

    let messageMedia;
    if (media.path) {
      messageMedia = MessageMedia.fromFilePath(media.path);
    } else if (media.base64 && media.mimetype) {
      messageMedia = new MessageMedia(media.mimetype, media.base64, media.filename);
    } else {
      throw new Error('Invalid media payload');
    }

    const result = await this.client.sendMessage(chatId, messageMedia, {
      caption: options.caption || '',
    });

    return {
      id: result.id?._serialized,
      to: chatId,
      timestamp: result.timestamp,
    };
  }

  async getChats() {
    this._ensureConnected();
    const chats = await this.client.getChats();
    return chats.map((chat) => ({
      id: chat.id?._serialized,
      name: chat.name,
      isGroup: chat.isGroup,
      unreadCount: chat.unreadCount,
      timestamp: chat.timestamp,
      archived: chat.archived,
      pinned: chat.pinned,
    }));
  }

  async getChat(chatId) {
    this._ensureConnected();
    const chat = await this.client.getChatById(chatId);
    if (!chat) return null;

    const messages = await chat.fetchMessages({ limit: 20 });

    return {
      id: chat.id?._serialized,
      name: chat.name,
      isGroup: chat.isGroup,
      unreadCount: chat.unreadCount,
      timestamp: chat.timestamp,
      messages: messages.map((msg) => ({
        id: msg.id?._serialized,
        body: msg.body,
        from: msg.from,
        to: msg.to,
        timestamp: msg.timestamp,
        fromMe: msg.fromMe,
        type: msg.type,
      })),
    };
  }

  async getContacts() {
    this._ensureConnected();
    const contacts = await this.client.getContacts();
    return contacts
      .filter((c) => c.isMyContact || c.isWAContact)
      .map((contact) => ({
        id: contact.id?._serialized,
        name: contact.name || contact.pushname || contact.number,
        number: contact.number,
        pushname: contact.pushname,
        isMyContact: contact.isMyContact,
        isWAContact: contact.isWAContact,
      }));
  }

  async getGroups() {
    this._ensureConnected();
    const chats = await this.client.getChats();
    return chats
      .filter((chat) => chat.isGroup)
      .map((group) => ({
        id: group.id?._serialized,
        name: group.name,
        participantsCount: group.participants?.length || 0,
        timestamp: group.timestamp,
      }));
  }

  async getProfile() {
    this._ensureConnected();
    const info = this.client.info;
    let profilePicture = null;

    try {
      profilePicture = await this.client.getProfilePicUrl(info.wid._serialized);
    } catch {
      // ignore
    }

    return {
      phoneNumber: info.wid?.user,
      pushName: info.pushname,
      platform: info.platform,
      profilePicture,
    };
  }
}

module.exports = WhatsappWebJsProvider;

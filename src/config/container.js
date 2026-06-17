const InstanceRepository = require('../repositories/InstanceRepository');
const InstanceLogRepository = require('../repositories/InstanceLogRepository');
const InstanceEventRepository = require('../repositories/InstanceEventRepository');
const UserRepository = require('../repositories/UserRepository');
const RefreshTokenRepository = require('../repositories/RefreshTokenRepository');
const ApiKeyRepository = require('../repositories/ApiKeyRepository');
const WebhookRepository = require('../repositories/WebhookRepository');

const InstanceManager = require('../whatsapp/InstanceManager');

const CacheService = require('../services/CacheService');
const AuthService = require('../services/AuthService');
const EventService = require('../services/EventService');
const InstanceService = require('../services/InstanceService');
const MessageService = require('../services/MessageService');
const ChatService = require('../services/ChatService');
const ProfileService = require('../services/ProfileService');
const HealthService = require('../services/HealthService');
const DashboardService = require('../services/DashboardService');
const ApiKeyService = require('../services/ApiKeyService');
const WebhookService = require('../services/WebhookService');

const SocketService = require('../websocket/SocketService');

let container = null;

function buildContainer() {
  if (container) return container;

  const instanceRepository = new InstanceRepository();
  const instanceLogRepository = new InstanceLogRepository();
  const instanceEventRepository = new InstanceEventRepository();
  const userRepository = new UserRepository();
  const refreshTokenRepository = new RefreshTokenRepository();
  const apiKeyRepository = new ApiKeyRepository();
  const webhookRepository = new WebhookRepository();
  const instanceManager = new InstanceManager();
  const cacheService = new CacheService();
  const socketService = new SocketService();
  const webhookService = new WebhookService({ webhookRepository });

  const eventService = new EventService({
    instanceEventRepository,
    instanceLogRepository,
    instanceRepository,
    socketService,
    webhookService,
  });

  const dashboardService = new DashboardService({ instanceRepository, instanceLogRepository });

  const instanceService = new InstanceService({
    instanceRepository,
    instanceLogRepository,
    instanceManager,
    cacheService,
    eventService,
    socketService,
    dashboardService,
    webhookService,
  });

  const messageService = new MessageService({
    instanceManager,
    instanceRepository,
    instanceLogRepository,
    socketService,
    webhookService,
  });

  const chatService = new ChatService({ instanceManager, instanceRepository });
  const profileService = new ProfileService({ instanceManager, instanceRepository });
  const healthService = new HealthService({ instanceRepository, instanceManager });
  const authService = new AuthService({ userRepository, refreshTokenRepository });
  const apiKeyService = new ApiKeyService({ apiKeyRepository });

  container = {
    instanceRepository,
    instanceLogRepository,
    instanceEventRepository,
    userRepository,
    refreshTokenRepository,
    apiKeyRepository,
    webhookRepository,
    instanceManager,
    cacheService,
    socketService,
    eventService,
    instanceService,
    messageService,
    chatService,
    profileService,
    healthService,
    dashboardService,
    authService,
    apiKeyService,
    webhookService,
  };

  return container;
}

function getContainer() {
  return buildContainer();
}

function resetContainer() {
  container = null;
}

module.exports = { buildContainer, getContainer, resetContainer };

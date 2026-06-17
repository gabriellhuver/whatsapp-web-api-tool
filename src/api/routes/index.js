const express = require('express');
const AuthController = require('../../controllers/AuthController');
const InstanceController = require('../../controllers/InstanceController');
const MessageController = require('../../controllers/MessageController');
const ChatController = require('../../controllers/ChatController');
const ProfileController = require('../../controllers/ProfileController');
const HealthController = require('../../controllers/HealthController');

const createAuthRoutes = require('./auth.routes');
const createInstanceRoutes = require('./instances.routes');
const createMessageRoutes = require('./messages.routes');
const createChatRoutes = require('./chats.routes');
const createContactRoutes = require('./contacts.routes');
const createGroupRoutes = require('./groups.routes');
const createProfileRoutes = require('./profile.routes');
const WebhookController = require('../../controllers/WebhookController');
const ApiKeyController = require('../../controllers/ApiKeyController');
const createApiKeyRoutes = require('./api-keys.routes');
const createWebhookRoutes = require('./webhooks.routes');

function createApiRouter(services) {
  const router = express.Router();

  const authController = new AuthController(services);
  const instanceController = new InstanceController(services);
  const messageController = new MessageController(services);
  const chatController = new ChatController(services);
  const profileController = new ProfileController(services);
  const healthController = new HealthController(services);
  const apiKeyController = new ApiKeyController(services);
  const webhookController = new WebhookController(services);

  router.use('/auth', createAuthRoutes(authController));
  router.use('/api-keys', createApiKeyRoutes(apiKeyController));
  router.use('/webhooks', createWebhookRoutes(webhookController));
  router.use('/instances', createInstanceRoutes(instanceController));
  router.use('/messages', createMessageRoutes(messageController));
  router.use('/chats', createChatRoutes(chatController));
  router.use('/contacts', createContactRoutes(chatController));
  router.use('/groups', createGroupRoutes(chatController));
  router.use('/profile', createProfileRoutes(profileController));

  return { router, healthController };
}

module.exports = createApiRouter;

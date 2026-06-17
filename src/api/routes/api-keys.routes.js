const express = require('express');
const { authenticate, authorizeAdmin } = require('../../middlewares/auth');
const { validate, schemas } = require('../../middlewares/validation');

function createApiKeyRoutes(apiKeyController) {
  const router = express.Router();

  router.use(authenticate);
  router.use(authorizeAdmin);

  /**
   * @swagger
   * /api/v1/api-keys:
   *   get:
   *     summary: List API keys (admin)
   *     tags: [API Keys]
   *     security:
   *       - bearerAuth: []
   */
  router.get('/', validate(schemas.apiKeyQuery, 'query'), apiKeyController.list);

  /**
   * @swagger
   * /api/v1/api-keys:
   *   post:
   *     summary: Create API key (admin)
   *     tags: [API Keys]
   *     security:
   *       - bearerAuth: []
   */
  router.post('/', validate(schemas.createApiKey), apiKeyController.create);

  /**
   * @swagger
   * /api/v1/api-keys/{id}/revoke:
   *   post:
   *     summary: Revoke API key (admin)
   *     tags: [API Keys]
   */
  router.post('/:id/revoke', apiKeyController.revoke);

  /**
   * @swagger
   * /api/v1/api-keys/{id}:
   *   delete:
   *     summary: Delete API key (admin)
   *     tags: [API Keys]
   */
  router.delete('/:id', apiKeyController.delete);

  return router;
}

module.exports = createApiKeyRoutes;

const express = require('express');
const { authenticate, authorizeAdmin } = require('../../middlewares/auth');
const { validate, schemas } = require('../../middlewares/validation');

function createWebhookRoutes(webhookController) {
  const router = express.Router();

  router.use(authenticate);
  router.use(authorizeAdmin);

  router.get('/events', webhookController.listEvents);
  router.get('/', validate(schemas.webhookQuery, 'query'), webhookController.list);
  router.post('/', validate(schemas.createWebhook), webhookController.create);
  router.put('/:id', validate(schemas.updateWebhook), webhookController.update);
  router.delete('/:id', webhookController.delete);
  router.post('/:id/test', webhookController.test);

  return router;
}

module.exports = createWebhookRoutes;

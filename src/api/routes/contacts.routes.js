const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createContactRoutes(chatController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/contacts:
   *   get:
   *     tags: [Contacts]
   *     summary: List contacts
   */
  router.get('/', validate(schemas.chatQuery, 'query'), chatController.listContacts);

  return router;
}

module.exports = createContactRoutes;

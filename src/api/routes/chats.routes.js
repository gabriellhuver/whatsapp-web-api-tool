const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createChatRoutes(chatController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/chats:
   *   get:
   *     tags: [Chats]
   *     summary: List chats
   */
  router.get('/', validate(schemas.chatQuery, 'query'), chatController.listChats);

  /**
   * @swagger
   * /api/v1/chats/{id}:
   *   get:
   *     tags: [Chats]
   *     summary: Get chat details
   */
  router.get('/:id', validate(schemas.chatQuery, 'query'), chatController.getChat);

  return router;
}

module.exports = createChatRoutes;

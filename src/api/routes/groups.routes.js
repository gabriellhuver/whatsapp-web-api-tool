const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createGroupRoutes(chatController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/groups:
   *   get:
   *     tags: [Groups]
   *     summary: List groups
   */
  router.get('/', validate(schemas.chatQuery, 'query'), chatController.listGroups);

  return router;
}

module.exports = createGroupRoutes;

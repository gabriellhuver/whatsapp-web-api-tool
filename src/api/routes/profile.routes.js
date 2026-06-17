const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createProfileRoutes(profileController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/profile:
   *   get:
   *     tags: [Profile]
   *     summary: Get profile information
   */
  router.get('/', validate(schemas.chatQuery, 'query'), profileController.getProfile);

  return router;
}

module.exports = createProfileRoutes;

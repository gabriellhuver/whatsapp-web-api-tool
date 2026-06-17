const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createAuthRoutes(authController) {
  const router = express.Router();

  /**
   * @swagger
   * /api/v1/auth/login:
   *   post:
   *     tags: [Auth]
   *     summary: Login
   *     security: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [email, password]
   *             properties:
   *               email: { type: string }
   *               password: { type: string }
   *     responses:
   *       200:
   *         description: Login successful
   */
  router.post('/login', validate(schemas.login), authController.login);

  /**
   * @swagger
   * /api/v1/auth/refresh:
   *   post:
   *     tags: [Auth]
   *     summary: Refresh access token
   *     security: []
   */
  router.post('/refresh', validate(schemas.refreshToken), authController.refresh);

  /**
   * @swagger
   * /api/v1/auth/logout:
   *   post:
   *     tags: [Auth]
   *     summary: Logout
   */
  router.post('/logout', validate(schemas.refreshToken), authController.logout);
  router.get('/session', authController.session);

  return router;
}

module.exports = createAuthRoutes;

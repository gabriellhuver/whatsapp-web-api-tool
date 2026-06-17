const express = require('express');

function createHealthRoutes(healthController) {
  const router = express.Router();

  /**
   * @swagger
   * /health:
   *   get:
   *     tags: [Health]
   *     summary: Health check
   *     security: []
   *     responses:
   *       200:
   *         description: Service health status
   */
  router.get('/', healthController.check);

  return router;
}

module.exports = createHealthRoutes;

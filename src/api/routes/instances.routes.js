const express = require('express');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

function createInstanceRoutes(instanceController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/instances:
   *   post:
   *     tags: [Instances]
   *     summary: Create instance
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [name]
   *             properties:
   *               name: { type: string }
   *               description: { type: string }
   *     responses:
   *       201:
   *         description: Instance created
   */
  router.post('/', validate(schemas.createInstance), instanceController.create);

  /**
   * @swagger
   * /api/v1/instances:
   *   get:
   *     tags: [Instances]
   *     summary: List instances
   */
  router.get('/', validate(schemas.instanceQuery, 'query'), instanceController.list);

  /**
   * @swagger
   * /api/v1/instances/{id}:
   *   get:
   *     tags: [Instances]
   *     summary: Get instance details
   */
  router.get('/:id', instanceController.getById);

  /**
   * @swagger
   * /api/v1/instances/{id}:
   *   delete:
   *     tags: [Instances]
   *     summary: Delete instance
   */
  router.delete('/:id', instanceController.delete);

  /**
   * @swagger
   * /api/v1/instances/{id}/start:
   *   post:
   *     tags: [Instances]
   *     summary: Start instance
   */
  router.post('/:id/start', instanceController.start);

  /**
   * @swagger
   * /api/v1/instances/{id}/stop:
   *   post:
   *     tags: [Instances]
   *     summary: Stop instance
   */
  router.post('/:id/stop', instanceController.stop);

  /**
   * @swagger
   * /api/v1/instances/{id}/restart:
   *   post:
   *     tags: [Instances]
   *     summary: Restart instance
   */
  router.post('/:id/restart', instanceController.restart);

  /**
   * @swagger
   * /api/v1/instances/{id}/logout:
   *   post:
   *     tags: [Instances]
   *     summary: Logout instance
   */
  router.post('/:id/logout', instanceController.logout);

  /**
   * @swagger
   * /api/v1/instances/{id}/qrcode:
   *   get:
   *     tags: [Instances]
   *     summary: Get QR code
   */
  router.get('/:id/qrcode', instanceController.getQRCode);

  /**
   * @swagger
   * /api/v1/instances/{id}/pairing-code:
   *   post:
   *     tags: [Instances]
   *     summary: Get pairing code
   */
  router.post('/:id/pairing-code', validate(schemas.pairingCode), instanceController.getPairingCode);

  /**
   * @swagger
   * /api/v1/instances/{id}/logs:
   *   get:
   *     tags: [Instances]
   *     summary: Get instance logs
   */
  router.get('/:id/logs', instanceController.getLogs);

  /**
   * @swagger
   * /api/v1/instances/{id}/events:
   *   get:
   *     tags: [Instances]
   *     summary: Get instance events
   */
  router.get('/:id/events', instanceController.getEvents);

  return router;
}

module.exports = createInstanceRoutes;

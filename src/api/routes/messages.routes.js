const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { validate, schemas } = require('../../middlewares/validation');
const { authenticate } = require('../../middlewares/auth');

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 16 * 1024 * 1024 },
});

function createMessageRoutes(messageController) {
  const router = express.Router();

  router.use(authenticate);

  /**
   * @swagger
   * /api/v1/messages/send:
   *   post:
   *     tags: [Messages]
   *     summary: Send text message
   */
  router.post('/send', validate(schemas.sendMessage), messageController.send);

  /**
   * @swagger
   * /api/v1/messages/send-media:
   *   post:
   *     tags: [Messages]
   *     summary: Send media message
   */
  router.post('/send-media', upload.single('media'), validate(schemas.sendMedia), messageController.sendMedia);

  return router;
}

module.exports = createMessageRoutes;

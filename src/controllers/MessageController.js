const { asyncHandler, successResponse } = require('../utils/helpers');

class MessageController {
  constructor({ messageService }) {
    this.messageService = messageService;
  }

  send = asyncHandler(async (req, res) => {
    const { instanceId, to, message } = req.body;
    const result = await this.messageService.sendMessage(instanceId, to, message);
    return successResponse(res, result, 'Message queued');
  });

  sendMedia = asyncHandler(async (req, res) => {
    const { instanceId, to, caption } = req.body;
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Media file is required' });
    }

    const result = await this.messageService.sendMedia(
      instanceId,
      to,
      { path: req.file.path, mimetype: req.file.mimetype, filename: req.file.originalname },
      { caption }
    );
    return successResponse(res, result, 'Media sent');
  });
}

module.exports = MessageController;

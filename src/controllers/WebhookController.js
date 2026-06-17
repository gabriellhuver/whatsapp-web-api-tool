const { asyncHandler, successResponse, paginatedResponse } = require('../utils/helpers');

class WebhookController {
  constructor({ webhookService }) {
    this.webhookService = webhookService;
  }

  listEvents = asyncHandler(async (_req, res) => {
    return successResponse(res, this.webhookService.listEvents());
  });

  list = asyncHandler(async (req, res) => {
    const result = await this.webhookService.listWebhooks(req.query);
    return paginatedResponse(res, result.items, {
      total: result.total,
      page: result.page,
      limit: result.limit,
      pages: Math.ceil(result.total / result.limit) || 1,
    });
  });

  create = asyncHandler(async (req, res) => {
    const createdBy = req.user?.sub || null;
    const webhook = await this.webhookService.createWebhook(req.body, createdBy);
    return successResponse(res, webhook, 'Webhook created', 201);
  });

  update = asyncHandler(async (req, res) => {
    const webhook = await this.webhookService.updateWebhook(req.params.id, req.body);
    return successResponse(res, webhook, 'Webhook updated');
  });

  delete = asyncHandler(async (req, res) => {
    const result = await this.webhookService.deleteWebhook(req.params.id);
    return successResponse(res, result, 'Webhook deleted');
  });

  test = asyncHandler(async (req, res) => {
    const result = await this.webhookService.testWebhook(req.params.id);
    return successResponse(res, result, 'Test webhook queued');
  });
}

module.exports = WebhookController;

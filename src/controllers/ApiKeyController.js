const { asyncHandler, successResponse, paginatedResponse } = require('../utils/helpers');

class ApiKeyController {
  constructor({ apiKeyService }) {
    this.apiKeyService = apiKeyService;
  }

  list = asyncHandler(async (req, res) => {
    const result = await this.apiKeyService.listKeys(req.query);
    return paginatedResponse(res, result.items, {
      total: result.total,
      page: result.page,
      limit: result.limit,
      pages: Math.ceil(result.total / result.limit) || 1,
    });
  });

  create = asyncHandler(async (req, res) => {
    const createdBy = req.user?.sub || null;
    const result = await this.apiKeyService.createKey(req.body, createdBy);
    return successResponse(res, result, 'API key created', 201);
  });

  revoke = asyncHandler(async (req, res) => {
    const result = await this.apiKeyService.revokeKey(req.params.id);
    return successResponse(res, result, 'API key revoked');
  });

  delete = asyncHandler(async (req, res) => {
    const result = await this.apiKeyService.deleteKey(req.params.id);
    return successResponse(res, result, 'API key deleted');
  });
}

module.exports = ApiKeyController;

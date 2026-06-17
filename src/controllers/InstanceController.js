const { asyncHandler, successResponse, paginatedResponse } = require('../utils/helpers');

class InstanceController {
  constructor({ instanceService, eventService }) {
    this.instanceService = instanceService;
    this.eventService = eventService;
  }

  create = asyncHandler(async (req, res) => {
    const instance = await this.instanceService.createInstance(req.body);
    return successResponse(res, instance, 'Instance created', 201);
  });

  list = asyncHandler(async (req, res) => {
    const result = await this.instanceService.listInstances(req.query);
    return paginatedResponse(res, result.items, {
      total: result.total,
      page: result.page,
      limit: result.limit,
      pages: Math.ceil(result.total / result.limit),
    });
  });

  getById = asyncHandler(async (req, res) => {
    const instance = await this.instanceService.getInstanceStatus(req.params.id);
    return successResponse(res, instance);
  });

  delete = asyncHandler(async (req, res) => {
    const result = await this.instanceService.deleteInstance(req.params.id);
    return successResponse(res, result, 'Instance deleted');
  });

  start = asyncHandler(async (req, res) => {
    const result = await this.instanceService.startInstance(req.params.id);
    return successResponse(res, result, 'Instance start queued');
  });

  stop = asyncHandler(async (req, res) => {
    const result = await this.instanceService.stopInstance(req.params.id);
    return successResponse(res, result, 'Instance stop queued');
  });

  restart = asyncHandler(async (req, res) => {
    const result = await this.instanceService.restartInstance(req.params.id);
    return successResponse(res, result, 'Instance restart queued');
  });

  logout = asyncHandler(async (req, res) => {
    const result = await this.instanceService.logoutInstance(req.params.id);
    return successResponse(res, result, 'Instance logged out');
  });

  getQRCode = asyncHandler(async (req, res) => {
    const result = await this.instanceService.getQRCode(req.params.id);
    return successResponse(res, result);
  });

  getPairingCode = asyncHandler(async (req, res) => {
    const result = await this.instanceService.getPairingCode(req.params.id, req.body.phoneNumber);
    return successResponse(res, result);
  });

  getLogs = asyncHandler(async (req, res) => {
    const result = await this.eventService.getLogs(req.params.id, req.query);
    return paginatedResponse(res, result.items, {
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
  });

  getEvents = asyncHandler(async (req, res) => {
    const result = await this.eventService.getEvents(req.params.id, req.query);
    return paginatedResponse(res, result.items, {
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
  });
}

module.exports = InstanceController;

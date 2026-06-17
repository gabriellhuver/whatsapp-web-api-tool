const { asyncHandler, successResponse } = require('../utils/helpers');

class HealthController {
  constructor({ healthService }) {
    this.healthService = healthService;
  }

  check = asyncHandler(async (_req, res) => {
    const health = await this.healthService.getHealth();
    const statusCode = health.status === 'UP' ? 200 : 503;
    return res.status(statusCode).json(health);
  });
}

module.exports = HealthController;

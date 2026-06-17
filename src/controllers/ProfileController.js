const { asyncHandler, successResponse } = require('../utils/helpers');

class ProfileController {
  constructor({ profileService }) {
    this.profileService = profileService;
  }

  getProfile = asyncHandler(async (req, res) => {
    const profile = await this.profileService.getProfile(req.query.instanceId);
    return successResponse(res, profile);
  });
}

module.exports = ProfileController;

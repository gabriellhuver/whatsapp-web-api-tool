const { asyncHandler, successResponse } = require('../utils/helpers');
const { setAuthCookie, clearAuthCookie, extractDashboardToken, verifyDashboardToken, COOKIE_NAME } = require('../middlewares/dashboardAuth');
const AppError = require('../utils/AppError');

class AuthController {
  constructor({ authService }) {
    this.authService = authService;
  }

  login = asyncHandler(async (req, res) => {
    const result = await this.authService.login(req.body.email, req.body.password);
    setAuthCookie(res, result.accessToken);
    return successResponse(res, result, 'Login successful');
  });

  refresh = asyncHandler(async (req, res) => {
    const result = await this.authService.refresh(req.body.refreshToken);
    setAuthCookie(res, result.accessToken);
    return successResponse(res, result, 'Token refreshed');
  });

  logout = asyncHandler(async (req, res) => {
    const result = await this.authService.logout(req.body.refreshToken);
    clearAuthCookie(res);
    return successResponse(res, result, 'Logged out');
  });

  session = asyncHandler(async (req, res) => {
    const token = extractDashboardToken(req);
    const user = verifyDashboardToken(token);
    if (!user) {
      throw new AppError('Not authenticated', 401);
    }

    if (!req.cookies?.[COOKIE_NAME] && token) {
      setAuthCookie(res, token);
    }

    return successResponse(res, {
      user: {
        id: user.sub,
        email: user.email,
        role: user.role,
      },
    });
  });
}

module.exports = AuthController;

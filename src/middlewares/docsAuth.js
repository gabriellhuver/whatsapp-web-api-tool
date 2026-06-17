const config = require('../config');
const { extractDashboardToken, verifyDashboardToken } = require('./dashboardAuth');
const AppError = require('../utils/AppError');

function requireDocsAuth(req, res, next) {
  if (config.env !== 'production') {
    return next();
  }

  const user = verifyDashboardToken(extractDashboardToken(req));
  if (!user) {
    if (req.accepts('html')) {
      const redirect = encodeURIComponent(req.originalUrl);
      return res.redirect(`/dashboard/login?redirect=${redirect}`);
    }
    return next(new AppError('Authentication required', 401));
  }

  req.user = user;
  return next();
}

module.exports = { requireDocsAuth };

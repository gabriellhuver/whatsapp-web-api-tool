const jwt = require('jsonwebtoken');
const config = require('../config');

const COOKIE_NAME = 'accessToken';

function verifyDashboardToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, config.jwt.secret);
  } catch {
    return null;
  }
}

function extractDashboardToken(req) {
  if (req.cookies?.[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

function requireDashboardAuth(req, res, next) {
  const user = verifyDashboardToken(extractDashboardToken(req));
  if (!user) {
    const redirect = encodeURIComponent(req.originalUrl);
    return res.redirect(`/dashboard/login?redirect=${redirect}`);
  }
  req.user = user;
  return next();
}

function isSecureCookie() {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return false;
}

function setAuthCookie(res, accessToken) {
  res.cookie(COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    path: '/',
    secure: isSecureCookie(),
  });
}

function redirectIfAuthenticated(req, res, next) {
  const user = verifyDashboardToken(extractDashboardToken(req));
  if (!user) return next();

  const redirect = req.query.redirect;
  if (typeof redirect === 'string' && redirect.startsWith('/dashboard') && !redirect.startsWith('/dashboard/login')) {
    return res.redirect(redirect);
  }
  return res.redirect('/dashboard');
}

module.exports = {
  COOKIE_NAME,
  verifyDashboardToken,
  extractDashboardToken,
  requireDashboardAuth,
  redirectIfAuthenticated,
  setAuthCookie,
  clearAuthCookie,
};

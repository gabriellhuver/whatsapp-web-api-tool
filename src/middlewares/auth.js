const jwt = require('jsonwebtoken');
const config = require('../config');
const AppError = require('../utils/AppError');
const {
  extractApiKeyFromRequest,
  extractBearerToken,
  isValidEnvApiKey,
} = require('../utils/apiKey');
const { COOKIE_NAME } = require('./dashboardAuth');

let apiKeyService = null;

function initAuth(services) {
  apiKeyService = services.apiKeyService;
}

function extractJwtFromRequest(req) {
  return extractBearerToken(req) || req.cookies?.[COOKIE_NAME] || null;
}

async function authenticate(req, _res, next) {
  try {
    const headerKey = extractApiKeyFromRequest(req);
    if (headerKey && apiKeyService) {
      const apiUser = await apiKeyService.validateKey(headerKey);
      if (apiUser === false) {
        return next(new AppError('Invalid API key', 401));
      }
      if (apiUser) {
        req.user = apiUser;
        return next();
      }
    }

    const token = extractJwtFromRequest(req);
    if (!token) {
      return next(new AppError('Authentication required', 401));
    }

    try {
      req.user = jwt.verify(token, config.jwt.secret);
      return next();
    } catch {
      if (apiKeyService) {
        const apiUser = await apiKeyService.validateKey(token);
        if (apiUser) {
          req.user = apiUser;
          return next();
        }
      } else if (config.apiKey && isValidEnvApiKey(token)) {
        req.user = { sub: 'api-key', role: 'api_key', email: 'api-key@system' };
        return next();
      }
      return next(new AppError('Invalid or expired token', 401));
    }
  } catch (err) {
    next(err);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const headerKey = extractApiKeyFromRequest(req);
    if (headerKey && apiKeyService) {
      const apiUser = await apiKeyService.validateKey(headerKey);
      if (apiUser && apiUser !== false) {
        req.user = apiUser;
        return next();
      }
    }

    const token = extractJwtFromRequest(req);
    if (!token) return next();

    try {
      req.user = jwt.verify(token, config.jwt.secret);
    } catch {
      if (apiKeyService) {
        const apiUser = await apiKeyService.validateKey(token);
        if (apiUser) req.user = apiUser;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

function authorizeAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin access required', 403));
  }
  next();
}

module.exports = { initAuth, authenticate, optionalAuth, authorizeAdmin };

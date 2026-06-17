const crypto = require('crypto');
const config = require('../config');

function extractApiKeyFromRequest(req) {
  const headerKey = req.headers['x-api-key'];
  if (headerKey) return headerKey.trim();

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('ApiKey ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function isValidEnvApiKey(key) {
  if (!config.apiKey || !key) return false;

  const expected = Buffer.from(config.apiKey);
  const received = Buffer.from(key);

  if (expected.length !== received.length) return false;

  return crypto.timingSafeEqual(expected, received);
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

module.exports = {
  extractApiKeyFromRequest,
  extractBearerToken,
  isValidEnvApiKey,
};

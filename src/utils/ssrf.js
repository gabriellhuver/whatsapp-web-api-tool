const dns = require('dns').promises;
const net = require('net');
const AppError = require('./AppError');
const config = require('../config');

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateOrLocalIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1') return true;
    if (lower.startsWith('fe80:')) return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrLocalIp(mapped);
    }
  }

  return false;
}

async function assertSafeWebhookUrl(urlString) {
  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    throw new AppError('Invalid webhook URL', 400);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new AppError('Webhook URL must use HTTP or HTTPS', 400);
  }

  if (config.env === 'production' && parsed.protocol === 'http:') {
    throw new AppError('Webhook URL must use HTTPS in production', 400);
  }

  if (parsed.username || parsed.password) {
    throw new AppError('Webhook URL must not include credentials', 400);
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname) {
    throw new AppError('Invalid webhook URL hostname', 400);
  }

  if (BLOCKED_HOSTNAMES.has(hostname)) {
    throw new AppError('Webhook URL hostname is not allowed', 400);
  }

  if (hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new AppError('Webhook URL hostname is not allowed', 400);
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrLocalIp(hostname)) {
      throw new AppError('Webhook URL must not target private or local addresses', 400);
    }
    return;
  }

  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new AppError('Webhook URL hostname could not be resolved', 400);
  }

  if (!addresses.length) {
    throw new AppError('Webhook URL hostname could not be resolved', 400);
  }

  for (const { address } of addresses) {
    if (isPrivateOrLocalIp(address)) {
      throw new AppError('Webhook URL must not resolve to private or local addresses', 400);
    }
  }
}

module.exports = { assertSafeWebhookUrl, isPrivateOrLocalIp };

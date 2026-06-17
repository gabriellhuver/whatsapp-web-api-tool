const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');
const { COOKIE_NAME } = require('../middlewares/dashboardAuth');

function parseCookieHeader(header) {
  if (!header) return {};
  return Object.fromEntries(
    header.split(';').map((part) => {
      const [key, ...rest] = part.trim().split('=');
      return [key, decodeURIComponent(rest.join('='))];
    })
  );
}

function extractSocketToken(socket) {
  if (socket.handshake.auth?.token) {
    return socket.handshake.auth.token;
  }
  const cookies = parseCookieHeader(socket.handshake.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function initializeWebSocket(io, socketService, instanceService) {
  socketService.initialize(io);

  io.use((socket, next) => {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      socket.user = jwt.verify(token, config.jwt.secret);
      return next();
    } catch {
      return next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    logger.debug('WebSocket client connected', {
      socketId: socket.id,
      userId: socket.user?.sub,
    });

    socket.on('join:dashboard', async () => {
      if (socket.user?.role !== 'admin') {
        socket.emit('error', { message: 'Admin access required' });
        return;
      }

      socket.join('dashboard');

      if (!instanceService) return;

      try {
        const statuses = await instanceService.getActiveInstanceStatuses();
        statuses.forEach((status) => {
          socket.emit('instance:status', status);
        });
      } catch (err) {
        logger.warn('Failed to push live instance statuses', { error: err.message });
      }
    });

    socket.on('join:instance', async (instanceId) => {
      if (!instanceId || typeof instanceId !== 'string') {
        socket.emit('error', { message: 'Invalid instance ID' });
        return;
      }

      if (!instanceService) {
        socket.emit('error', { message: 'Instance service unavailable' });
        return;
      }

      try {
        await instanceService.getInstanceStatus(instanceId);
        socket.join(`instance:${instanceId}`);
      } catch {
        socket.emit('error', { message: 'Instance not found' });
      }
    });

    socket.on('leave:instance', (instanceId) => {
      if (instanceId) {
        socket.leave(`instance:${instanceId}`);
      }
    });

    socket.on('disconnect', () => {
      logger.debug('WebSocket client disconnected', { socketId: socket.id });
    });
  });

  logger.info('WebSocket initialized');
}

module.exports = { initializeWebSocket };

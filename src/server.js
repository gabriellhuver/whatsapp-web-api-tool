const http = require('http');
const { Server } = require('socket.io');
const config = require('./config');
const { connectDatabase } = require('./config/database');
const { connectRedis } = require('./config/redis');
const { buildContainer } = require('./config/container');
const { initAuth } = require('./middlewares/auth');
const { initializeQueues, closeQueues } = require('./queues');
const { initializeWorkers } = require('./jobs/workers');
const { initializeWebSocket } = require('./websocket');
const createApp = require('./app');
const logger = require('./utils/logger');

let server = null;
let workers = [];

async function bootstrap() {
  await connectDatabase();
  await connectRedis();

  const services = buildContainer();
  initAuth(services);
  initializeQueues();
  workers = initializeWorkers(services);

  await services.authService.seedAdmin();

  const app = createApp(services);
  server = http.createServer(app);

  const io = new Server(server, {
    cors: { origin: config.cors.origin, methods: ['GET', 'POST'] },
  });

  initializeWebSocket(io, services.socketService, services.instanceService);

  server.listen(config.port, config.host, async () => {
    logger.info(`Server running on http://${config.host}:${config.port}`);
    logger.info(`Swagger docs: http://localhost:${config.port}/docs`);
    logger.info(`Dashboard: http://localhost:${config.port}/dashboard`);
    if (config.apiKey) {
      logger.info('API Key authentication enabled');
    }

    setTimeout(async () => {
      try {
        await services.instanceService.restoreSessions();
      } catch (err) {
        logger.error('Session restore failed', { error: err.message });
      }
    }, 5000);
  });
}

async function shutdown(signal) {
  logger.info(`${signal} received, shutting down gracefully...`);

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await Promise.all(workers.map((w) => w.close()));
  await closeQueues();

  const { disconnectDatabase } = require('./config/database');
  const { disconnectRedis } = require('./config/redis');
  await disconnectDatabase();
  await disconnectRedis();

  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason: reason?.message || reason });
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  shutdown('uncaughtException');
});

bootstrap().catch((err) => {
  logger.error('Failed to start server', { error: err.message, stack: err.stack });
  process.exit(1);
});

const express = require('express');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const config = require('./config');
const swaggerSpec = require('./config/swagger');
const dashboardLabels = require('./utils/dashboardLabels');
const createApiRouter = require('./api/routes');
const createHealthRoutes = require('./api/routes/health.routes');
const DashboardController = require('./controllers/DashboardController');
const { requireDashboardAuth, redirectIfAuthenticated } = require('./middlewares/dashboardAuth');
const { requireDocsAuth } = require('./middlewares/docsAuth');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

function createApp(services) {
  const app = express();

  const sessionsPath = config.sessions.path;
  const uploadsPath = path.join(process.cwd(), 'uploads');
  [sessionsPath, uploadsPath].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'dashboard/views'));
  app.locals.eventLabel = dashboardLabels.eventLabel;
  app.locals.statusLabel = dashboardLabels.statusLabel;
  app.locals.statusColor = (status) => dashboardLabels.STATUS_COLORS[status] || 'secondary';
  app.locals.summarizeEventPayload = dashboardLabels.summarizeEventPayload;

  app.use(helmet({
    contentSecurityPolicy: false,
  }));
  app.use(cors({ origin: config.cors.origin }));
  app.use(compression());
  app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(express.static(path.join(__dirname, 'dashboard/public')));

  const limiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.env === 'development' ? 1000 : config.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => config.env === 'development' && req.path.includes('/auth/login'),
  });
  app.use('/api', limiter);

  const { router: apiRouter, healthController } = createApiRouter(services);
  const dashboardController = new DashboardController(services);

  app.use('/health', createHealthRoutes(healthController));
  app.use('/api/v1', apiRouter);

  app.use('/docs', requireDocsAuth, swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'WhatsApp API Docs',
  }));

  app.get('/docs.json', requireDocsAuth, (_req, res) => {
    res.json(swaggerSpec);
  });

  app.get('/', (_req, res) => res.redirect('/dashboard'));
  app.get('/dashboard/login', redirectIfAuthenticated, dashboardController.login);
  app.get('/dashboard', requireDashboardAuth, dashboardController.index);
  app.get('/dashboard/api-keys', requireDashboardAuth, dashboardController.apiKeys);
  app.get('/dashboard/webhooks', requireDashboardAuth, dashboardController.webhooks);
  app.get('/dashboard/instances/:id', requireDashboardAuth, dashboardController.instanceDetail);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;

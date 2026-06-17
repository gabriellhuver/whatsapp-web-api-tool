const { asyncHandler } = require('../utils/helpers');

class DashboardController {
  constructor({ dashboardService, instanceService, eventService }) {
    this.dashboardService = dashboardService;
    this.instanceService = instanceService;
    this.eventService = eventService;
  }

  index = asyncHandler(async (_req, res) => {
    const [stats, listResult] = await Promise.all([
      this.dashboardService.getStats(),
      this.instanceService.listInstances({ limit: 20 }),
    ]);

    res.render('dashboard/index', {
      title: 'Dashboard',
      stats,
      instances: listResult.items,
    });
  });

  instanceDetail = asyncHandler(async (req, res) => {
    const instance = await this.instanceService.getInstanceStatus(req.params.id);
    const instanceId = req.params.id;
    const [logs, events, qrData] = await Promise.all([
      this.eventService.getLogs(instanceId, { limit: 50 }),
      this.eventService.getEvents(instanceId, { limit: 30 }),
      this.instanceService.getCachedQRCode(instanceId),
    ]);

    res.render('dashboard/instance', {
      title: `Instance: ${instance.name}`,
      instance,
      logs: logs.items,
      events: events.items,
      qrData,
    });
  });

  login = asyncHandler(async (_req, res) => {
    res.render('dashboard/login', { title: 'Login', error: null });
  });

  apiKeys = asyncHandler(async (_req, res) => {
    res.render('dashboard/api-keys', { title: 'API Keys' });
  });

  webhooks = asyncHandler(async (_req, res) => {
    res.render('dashboard/webhooks', { title: 'Webhooks' });
  });
}

module.exports = DashboardController;

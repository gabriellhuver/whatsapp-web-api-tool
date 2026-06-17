const crypto = require('crypto');
const { WEBHOOK_EVENTS } = require('../config/webhookEvents');
const { getQueues } = require('../queues');
const { assertSafeWebhookUrl } = require('../utils/ssrf');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

class WebhookService {
  constructor({ webhookRepository }) {
    this.webhookRepository = webhookRepository;
  }

  listEvents() {
    return WEBHOOK_EVENTS;
  }

  async listWebhooks(options = {}) {
    return this.webhookRepository.findAll(options);
  }

  async getWebhook(id) {
    const webhook = await this.webhookRepository.findById(id);
    if (!webhook) throw new AppError('Webhook not found', 404);
    return webhook;
  }

  async createWebhook(data, createdBy = null) {
    this._validateEvents(data.events);
    await assertSafeWebhookUrl(data.url);

    return this.webhookRepository.create({
      name: data.name,
      url: data.url,
      secret: data.secret || null,
      events: data.events,
      instanceId: data.instanceId || null,
      isActive: data.isActive !== false,
      createdBy,
    });
  }

  async updateWebhook(id, data) {
    await this.getWebhook(id);
    if (data.events) this._validateEvents(data.events);
    if (data.url) await assertSafeWebhookUrl(data.url);

    const update = { ...data };
    if (update.instanceId === '') update.instanceId = null;

    return this.webhookRepository.updateById(id, update);
  }

  async deleteWebhook(id) {
    await this.getWebhook(id);
    await this.webhookRepository.deleteById(id);
    return { deleted: true };
  }

  async testWebhook(id) {
    const webhook = await this.getWebhook(id);
    const event = webhook.events[0] || 'instance.status';

    await this._queueDelivery({
      webhook,
      instanceId: webhook.instanceId?.toString() || null,
      event,
      data: {
        test: true,
        message: 'Webhook test from WhatsApp Platform',
      },
    });

    return { queued: true, event };
  }

  async dispatch(instanceId, event, data = {}) {
    try {
      const webhooks = await this.webhookRepository.findMatching(instanceId, event);
      if (!webhooks.length) return;

      await Promise.all(
        webhooks.map((webhook) =>
          this._queueDelivery({
            webhook,
            instanceId,
            event,
            data,
          })
        )
      );
    } catch (err) {
      logger.warn('Webhook dispatch failed', {
        instanceId,
        event,
        error: err.message,
      });
    }
  }

  async deliverWebhook({ webhookId, url, secret, instanceId, event, data }) {
    await assertSafeWebhookUrl(url);

    const payload = {
      event,
      instanceId,
      timestamp: new Date().toISOString(),
      data,
    };

    const body = JSON.stringify(payload);
    const headers = {
      'Content-Type': 'application/json',
      'User-Agent': 'WhatsApp-Platform-Webhook/1.0',
      'X-Webhook-Event': event,
    };

    if (secret) {
      headers['X-Webhook-Signature'] = this._signPayload(body, secret);
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    await this.webhookRepository.updateById(webhookId, {
      lastTriggeredAt: new Date(),
      lastError: null,
    });

    return { status: response.status };
  }

  async _queueDelivery({ webhook, instanceId, event, data }) {
    const queues = getQueues();
    await queues.webhookDelivery.add(
      'deliver',
      {
        webhookId: webhook._id.toString(),
        url: webhook.url,
        secret: webhook.secret,
        instanceId,
        event,
        data,
      },
      {
        removeOnComplete: true,
        removeOnFail: 100,
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      }
    );
  }

  async recordDeliveryFailure(webhookId, error) {
    await this.webhookRepository.updateById(webhookId, {
      lastError: error,
    });
  }

  _signPayload(body, secret) {
    return crypto.createHmac('sha256', secret).update(body).digest('hex');
  }

  _validateEvents(events) {
    if (!Array.isArray(events) || !events.length) {
      throw new AppError('At least one event is required', 400);
    }

    const invalid = events.filter((e) => !WEBHOOK_EVENTS.includes(e));
    if (invalid.length) {
      throw new AppError(`Invalid events: ${invalid.join(', ')}`, 400);
    }
  }
}

module.exports = WebhookService;

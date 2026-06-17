const Joi = require('joi');
const AppError = require('../utils/AppError');

function validate(schema, property = 'body') {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => d.message);
      return next(new AppError('Validation error', 400, details));
    }

    req[property] = value;
    next();
  };
}

const schemas = {
  login: Joi.object({
    email: Joi.string().pattern(/^[^\s@]+@[^\s@]+$/).required().messages({
      'string.pattern.base': '"email" must be a valid email',
    }),
    password: Joi.string().min(6).required(),
  }),

  refreshToken: Joi.object({
    refreshToken: Joi.string().required(),
  }),

  createInstance: Joi.object({
    name: Joi.string().min(1).max(100).required(),
    description: Joi.string().max(500).allow('').optional(),
    autoStart: Joi.boolean().optional(),
  }),

  sendMessage: Joi.object({
    instanceId: Joi.string().required(),
    to: Joi.string().required(),
    message: Joi.string().min(1).max(4096).required(),
  }),

  sendMedia: Joi.object({
    instanceId: Joi.string().required(),
    to: Joi.string().required(),
    caption: Joi.string().max(1024).allow('').optional(),
  }),

  pairingCode: Joi.object({
    phoneNumber: Joi.string().pattern(/^\d{10,15}$/).required(),
  }),

  instanceQuery: Joi.object({
    status: Joi.string().optional(),
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
  }),

  chatQuery: Joi.object({
    instanceId: Joi.string().required(),
  }),

  createApiKey: Joi.object({
    name: Joi.string().min(1).max(100).required(),
    expiresAt: Joi.date().iso().greater('now').optional().allow(null),
  }),

  apiKeyQuery: Joi.object({
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
  }),

  createWebhook: Joi.object({
    name: Joi.string().min(1).max(100).required(),
    url: Joi.string().uri({ scheme: ['http', 'https'] }).required(),
    secret: Joi.string().max(256).allow('', null).optional(),
    events: Joi.array().items(Joi.string()).min(1).required(),
    instanceId: Joi.string().allow('', null).optional(),
    isActive: Joi.boolean().optional(),
  }),

  updateWebhook: Joi.object({
    name: Joi.string().min(1).max(100).optional(),
    url: Joi.string().uri({ scheme: ['http', 'https'] }).optional(),
    secret: Joi.string().max(256).allow('', null).optional(),
    events: Joi.array().items(Joi.string()).min(1).optional(),
    instanceId: Joi.string().allow('', null).optional(),
    isActive: Joi.boolean().optional(),
  }),

  webhookQuery: Joi.object({
    page: Joi.number().integer().min(1).optional(),
    limit: Joi.number().integer().min(1).max(100).optional(),
  }),
};

module.exports = { validate, schemas };

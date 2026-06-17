const { serializeError } = require('../utils/helpers');
const logger = require('../utils/logger');

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`,
  });
}

function errorHandler(err, req, res, _next) {
  const { message, statusCode, details } = serializeError(err);

  if (statusCode >= 500) {
    logger.error('Unhandled error', {
      message: err.message,
      stack: err.stack,
      path: req.path,
      method: req.method,
    });
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details && { details }),
    ...(process.env.NODE_ENV !== 'production' && err.stack && { stack: err.stack }),
  });
}

module.exports = { notFoundHandler, errorHandler };

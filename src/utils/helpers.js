const AppError = require('./AppError');

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function successResponse(res, data = null, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function paginatedResponse(res, data, pagination, message = 'Success') {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination,
  });
}

function normalizePhoneNumber(phone) {
  if (!phone) return null;
  return phone.replace(/\D/g, '');
}

function serializeError(error) {
  if (error instanceof AppError) {
    return { message: error.message, statusCode: error.statusCode, details: error.details };
  }
  return { message: error.message || 'Internal server error', statusCode: 500 };
}

module.exports = {
  asyncHandler,
  successResponse,
  paginatedResponse,
  normalizePhoneNumber,
  serializeError,
};

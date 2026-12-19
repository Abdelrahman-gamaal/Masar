import sequelizePackage from 'sequelize';
const { ConnectionError } = sequelizePackage;
import AppError from '../utils/AppError.js';
import logger from '../config/logger.js';

export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let error;
  if (err instanceof AppError) {
    error = err;
  } else if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    error = new AppError('Invalid request data', 400, 'VALIDATION_ERROR');
  } else if (err instanceof ConnectionError || err?.name === 'SequelizeConnectionAcquireTimeoutError') {
    error = new AppError('Database temporarily unavailable', 503, 'DATABASE_UNAVAILABLE');
  } else {
    error = new AppError('Internal server error', 500, 'INTERNAL_SERVER_ERROR');
  }

  if (error.statusCode >= 500) {
    // Avoid ORM SQL strings, credentials, raw request content and sensitive error messages.
    logger.error({
      requestId: req.id,
      code: error.code,
      errorType: err?.name || 'Error'
    }, 'Request failed');
  }

  const payload = { code: error.code, message: error.message };
  if (error.details !== undefined && error.statusCode < 500) {
    payload.details = error.details;
  }

  return res.status(error.statusCode).json({ success: false, error: payload });
};

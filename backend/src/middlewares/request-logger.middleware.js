import { randomUUID } from 'node:crypto';
import logger from '../config/logger.js';

export default function requestLogger(req, res, next) {
  req.id = randomUUID();
  res.setHeader('X-Request-ID', req.id);
  const start = process.hrtime.bigint();

  res.once('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    logger[level]({
      requestId: req.id,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      elapsedMs: Math.round(elapsedMs * 100) / 100
    }, 'HTTP request');
  });

  next();
};

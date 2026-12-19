import pino from 'pino';
import env from './env.js';

export default pino({
  level: env.LOG_LEVEL,
  base: { service: 'progress-backend', environment: env.NODE_ENV }
});

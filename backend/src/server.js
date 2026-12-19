import createApp from './app.js';
import env from './config/env.js';
import logger from './config/logger.js';
import sequelize from './database/connection.js';
import './database/associations.js';

async function start() {
  let server;
  try {
    await sequelize.authenticate();
    logger.info('MySQL connection established');

    server = createApp().listen(env.PORT, env.HOST, () => {
      logger.info({ host: env.HOST, port: env.PORT }, 'PROGRESS backend started');
    });

    server.on('error', async (err) => {
      logger.error({ errorType: err.name, code: err.code }, 'HTTP server failed');
      await sequelize.close().catch(() => {});
      process.exitCode = 1;
    });

    let shuttingDown = false;
    async function shutdown(signal) {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info({ signal }, 'Server shutting down');
      server.close(async (err) => {
        if (err) process.exitCode = 1;
        try {
          await sequelize.close();
        } catch {
          process.exitCode = 1;
        }
      });
    }

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    logger.error({ errorType: err?.name || 'Error', code: err?.original?.code }, 'Backend startup failed');
    await sequelize.close().catch(() => {});
    process.exitCode = 1;
  }
}

start();

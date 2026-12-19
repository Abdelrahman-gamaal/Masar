import { fileURLToPath, pathToFileURL } from 'node:url';
import { Umzug, SequelizeStorage } from 'umzug';
import sequelize from './connection.js';
import logger from '../config/logger.js';

const kind = process.argv[2];

async function run() {
  try {
    if (kind !== 'migrations' && kind !== 'seeders') {
      throw new Error('Use npm run db:migrate or npm run db:seed');
    }

    const directory = fileURLToPath(new URL('./' + kind + '/', import.meta.url));
    const runner = new Umzug({
      migrations: {
        glob: ['*.js', { cwd: directory }],
        resolve: ({ name, path, context }) => ({
          name,
          path,
          up: async () => {
            const migration = await import(pathToFileURL(path).href);
            return migration.up({ context });
          },
          down: async () => {
            const migration = await import(pathToFileURL(path).href);
            return migration.down({ context });
          }
        })
      },
      context: sequelize.getQueryInterface(),
      storage: new SequelizeStorage({
        sequelize,
        tableName: kind === 'migrations' ? 'SequelizeMeta' : 'SequelizeData'
      }),
      logger
    });

    await sequelize.authenticate();
    await runner.up();
    logger.info({ kind }, 'Database operations completed');
  } catch (err) {
    logger.error({ kind, errorType: err?.name || 'Error' }, 'Database operations failed');
    process.exitCode = 1;
  } finally {
    try {
      await sequelize.close();
    } catch {
      process.exitCode = 1;
    }
  }
}

await run();

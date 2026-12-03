import { env, resolveDatabasePath } from './config/env.js';
import { createApp } from './app.js';
import { createContainer } from './container.js';
import { openDatabase } from './db/connection.js';
import { seedDatabase } from './db/seed.js';
import { logger } from './lib/logger.js';

const db = openDatabase(resolveDatabasePath());
const container = createContainer(db, env);

const interrupted = container.supervisor.recoverInterruptedRuns();
if (interrupted > 0) logger.warn({ interrupted }, 'Marked runs interrupted by the previous shutdown as FAILED');

// First boot convenience: seed synthetic cases into an empty database.
if (container.repos.cases.list().length === 0) {
  logger.info({ count: seedDatabase(container.repos) }, 'Seeded synthetic sample cases');
}

const server = createApp(container, { corsOrigin: env.CORS_ORIGIN }).listen(env.PORT, () => {
  logger.info({ port: env.PORT, llm: container.llm.name }, 'Onboarding reviewer API listening');
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Shutting down');
  server.close(() => {
    db.close();
    process.exit(0);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

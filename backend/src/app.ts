import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Container } from './container.js';
import { logger } from './lib/logger.js';
import { casesRouter } from './routes/cases.js';
import { errorHandler, notFoundHandler } from './routes/errorHandler.js';
import { metaRouter } from './routes/meta.js';
import { runsRouter } from './routes/runs.js';

/**
 * Build the Express app: security headers, CORS allow-list, body-size limit, request logging,
 * API routes and error handling. Takes the container so tests can inject an in-memory setup.
 */
export function createApp(container: Container, opts: { corsOrigin?: string } = {}): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: opts.corsOrigin ?? false }));
  app.use(express.json({ limit: '256kb' }));
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      // Log only what is needed for tracing — never request bodies (they contain case data).
      serializers: {
        req: (req: { method: string; url: string }) => ({ method: req.method, url: req.url }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );

  app.use('/api', metaRouter(container));
  app.use('/api/cases', casesRouter(container));
  app.use('/api/runs', runsRouter(container));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

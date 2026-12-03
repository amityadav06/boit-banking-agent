import cors from 'cors';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Container } from './container.js';
import { notFound } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { casesRouter } from './routes/cases.js';
import { errorHandler, notFoundHandler } from './routes/errorHandler.js';
import { metaRouter } from './routes/meta.js';
import { runsRouter } from './routes/runs.js';

/**
 * Build the Express app: security headers, CORS allow-list, body-size limit, request logging,
 * API routes and error handling. Takes the container so tests can inject an in-memory setup.
 */
export function createApp(container: Container, opts: { corsOrigin?: string; frontendDist?: string | null } = {}): express.Express {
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

  if (opts.frontendDist) serveFrontend(app, opts.frontendDist);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

/**
 * Serve the built React app from the same origin as the API (one service to deploy, no CORS).
 * Hashed assets are cached for a year; any other GET outside /api returns index.html so
 * client-side routes such as /app work on a hard refresh.
 */
function serveFrontend(app: express.Express, dir: string): void {
  app.use('/assets', express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use('/assets', (_req, _res, next) => next(notFound('Asset')));
  app.use(express.static(dir, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dir, 'index.html'));
  });
}

/**
 * Structured JSON logger (pino). Credentials are redacted; case payloads are never logged.
 * Pretty-printed in development only.
 */

import { pino } from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: { paths: ['req.headers.authorization', '*.apiKey'], remove: true },
  ...(env.NODE_ENV === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } } }
    : {}),
});

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));
// backend/src/config -> repo root
dotenv.config({ path: path.resolve(here, '../../../.env'), quiet: true });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_PATH: z.string().default('./data/onboarding.db'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LLM_PROVIDER: z.enum(['mock', 'anthropic']).default('mock'),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5-5'),
  /** Simulated LLM latency for the mock provider so the agent workflow is observable in the UI. */
  MOCK_LLM_LATENCY_MS: z.coerce.number().int().min(0).max(10_000).default(900),
  AGENT_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  AGENT_TIMEOUT_MS: z.coerce.number().int().min(100).default(8000),
  AGENT_RETRY_BASE_DELAY_MS: z.coerce.number().int().min(0).default(150),
  AUTO_EXECUTE_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).default(0.85),
  /**
   * Allow POST /api/admin/reset. Defaults to on outside production. Set "true" on a public demo
   * so visitors can restore the sample cases; it only ever re-seeds synthetic data.
   */
  ALLOW_DEMO_RESET: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  /** Built frontend to serve from the API in production (relative to backend/). Single-service deploys. */
  FRONTEND_DIST: z.string().default('../frontend/dist'),
});

export type Env = z.infer<typeof EnvSchema>;

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  // Fail fast on misconfiguration rather than running with surprising defaults.
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

/** Validated configuration. Start-up fails if any variable is invalid. */
export const env: Env = parsed.data;

/** Resolve the SQLite path relative to the backend package, keeping ':memory:' intact. */
export function resolveDatabasePath(p: string = env.DATABASE_PATH): string {
  if (p === ':memory:') return p;
  return path.isAbsolute(p) ? p : path.resolve(here, '../..', p);
}

/** Absolute path of the built frontend, or null when it has not been built. */
export function resolveFrontendDist(p: string = env.FRONTEND_DIST): string | null {
  const dir = path.isAbsolute(p) ? p : path.resolve(here, '../..', p);
  return fs.existsSync(path.join(dir, 'index.html')) ? dir : null;
}

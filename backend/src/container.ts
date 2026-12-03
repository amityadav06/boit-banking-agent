import { ActionExecutor } from './actions/actionExecutor.js';
import { createAgentRegistry } from './agents/index.js';
import type { AgentRegistry } from './agents/index.js';
import type { Env } from './config/env.js';
import type { DB } from './db/connection.js';
import type { Repositories } from './db/repositories/index.js';
import { createRepositories } from './db/repositories/index.js';
import type { LLMProvider } from './llm/index.js';
import { createLLMProvider } from './llm/index.js';
import { RunEventBus } from './orchestrator/runEvents.js';
import { Supervisor } from './orchestrator/supervisor.js';

/** Composition root: the one place where concrete dependencies are wired together. */
export interface Container {
  db: DB;
  repos: Repositories;
  agents: AgentRegistry;
  llm: LLMProvider;
  executor: ActionExecutor;
  supervisor: Supervisor;
  events: RunEventBus;
  allowAdmin: boolean;
}

/** The configuration the container needs (a subset of `Env`, so tests can pass only these). */
export type ContainerEnv = Pick<
  Env,
  | 'NODE_ENV'
  | 'LLM_PROVIDER'
  | 'ANTHROPIC_API_KEY'
  | 'ANTHROPIC_MODEL'
  | 'MOCK_LLM_LATENCY_MS'
  | 'AGENT_MAX_ATTEMPTS'
  | 'AGENT_TIMEOUT_MS'
  | 'AGENT_RETRY_BASE_DELAY_MS'
  | 'AUTO_EXECUTE_MIN_CONFIDENCE'
  | 'ALLOW_DEMO_RESET'
>;

/**
 * Composition root: wires repositories, agents, the LLM provider, the executor and the
 * supervisor. Pass `overrides.llm` to substitute a provider in tests.
 */
export function createContainer(db: DB, env: ContainerEnv, overrides: { llm?: LLMProvider } = {}): Container {
  const events = new RunEventBus();
  const repos = createRepositories(db, events);
  const agents = createAgentRegistry();
  const llm = overrides.llm ?? createLLMProvider(env);
  const executor = new ActionExecutor(db, repos);
  const supervisor = new Supervisor({
    repos,
    agents,
    llm,
    executor,
    config: {
      retry: {
        maxAttempts: env.AGENT_MAX_ATTEMPTS,
        timeoutMs: env.AGENT_TIMEOUT_MS,
        baseDelayMs: env.AGENT_RETRY_BASE_DELAY_MS,
      },
      autoExecuteMinConfidence: env.AUTO_EXECUTE_MIN_CONFIDENCE,
    },
  });
  return { db, repos, agents, llm, executor, supervisor, events, allowAdmin: env.ALLOW_DEMO_RESET ?? env.NODE_ENV !== 'production' };
}

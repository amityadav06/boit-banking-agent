import type { AgentName, FaultPlan } from '../contracts/index.js';
import { sleep } from '../lib/time.js';

export class InjectedFaultError extends Error {
  constructor(agent: AgentName, attempt: number) {
    super(`Injected fault: ${agent} threw on attempt ${attempt}`);
    this.name = 'InjectedFaultError';
  }
}

/**
 * Wraps an agent invocation so tests and demos can prove the retry / fallback paths.
 * Lives in the orchestrator — agents themselves contain no test hooks.
 */
export async function invokeWithFaults<T>(
  plan: FaultPlan | undefined,
  agent: AgentName,
  attempt: number,
  timeoutMs: number,
  invoke: () => Promise<T>,
): Promise<T | Record<string, unknown>> {
  if (!plan || attempt > plan.failAttempts) return invoke();
  switch (plan.mode) {
    case 'THROW':
      throw new InjectedFaultError(agent, attempt);
    case 'INVALID_OUTPUT':
      // Simulates an LLM-backed agent returning incomplete / malformed structured output.
      return { agent, partial: true };
    case 'TIMEOUT':
      await sleep(timeoutMs + 50);
      return invoke();
  }
}

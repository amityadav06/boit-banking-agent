import type { AgentExecutionResult, AgentInput, AgentName, FaultPlan } from '../contracts/index.js';
import type { Agent } from '../agents/index.js';
import type { RunRepository } from '../db/repositories/index.js';
import type { LLMProvider } from '../llm/index.js';
import { errorMessage } from '../lib/errors.js';
import { sha256 } from '../lib/hash.js';
import { nowIso, sleep, withTimeout } from '../lib/time.js';
import { invokeWithFaults } from './faultInjection.js';

export interface RetryPolicy {
  maxAttempts: number;
  timeoutMs: number;
  baseDelayMs: number;
}

export interface AgentRunDeps {
  runId: string;
  llm: LLMProvider;
  runs: RunRepository;
  retry: RetryPolicy;
  fault?: FaultPlan | undefined;
}

export class OutputContractError extends Error {
  constructor(agent: AgentName, issues: string) {
    super(`${agent} returned output violating its contract: ${issues}`);
    this.name = 'OutputContractError';
  }
}

/**
 * Executes one agent with: input-contract validation, per-attempt timeout (with abort),
 * output-contract validation, bounded retries with exponential backoff, and a
 * conservative fallback once attempts are exhausted. Every attempt is audited.
 */
export async function runAgent<K extends AgentName>(
  agent: Agent<K>,
  input: AgentInput<K>,
  deps: AgentRunDeps,
): Promise<AgentExecutionResult<K>> {
  const { runId, runs, retry } = deps;
  const inputHash = sha256(input);
  const errors: string[] = [];
  const runStarted = Date.now();

  const audit = (attempt: number, status: 'SUCCEEDED' | 'FAILED' | 'FALLBACK', startedAt: string, t0: number, output: unknown, error: string | null) =>
    runs.insertAudit({ runId, agent: agent.name, attempt, status, inputHash, output, error, startedAt, finishedAt: nowIso(), durationMs: Date.now() - t0 });

  // Input contract — a violation is deterministic, so retrying would be pointless.
  const parsedInput = agent.inputSchema.safeParse(input);
  if (!parsedInput.success) {
    const t0 = Date.now();
    const msg = `Input contract violation: ${parsedInput.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`;
    errors.push(msg);
    audit(1, 'FAILED', nowIso(), t0, undefined, msg);
    runs.appendTrace(runId, 'AGENT_ATTEMPT_FAILED', msg, agent.name, { attempt: 1, retryable: false });
    return fallbackResult(agent, deps, errors, 1, inputHash, runStarted);
  }

  for (let attempt = 1; attempt <= retry.maxAttempts; attempt++) {
    const startedAt = nowIso();
    const t0 = Date.now();
    const controller = new AbortController();
    runs.appendTrace(runId, 'AGENT_STARTED', `${agent.name} attempt ${attempt}/${retry.maxAttempts}`, agent.name, { attempt, inputHash });
    try {
      const raw = await withTimeout(
        invokeWithFaults(deps.fault, agent.name, attempt, retry.timeoutMs, () =>
          agent.execute(parsedInput.data, {
            runId,
            attempt,
            llm: deps.llm,
            signal: controller.signal,
            // Progress from a timed-out (aborted) attempt is dropped so the trace stays truthful.
            progress: (step) => {
              if (!controller.signal.aborted) runs.appendTrace(runId, 'AGENT_PROGRESS', step, agent.name, { attempt });
            },
          }),
        ),
        retry.timeoutMs,
      );
      const parsed = agent.outputSchema.safeParse(raw);
      if (!parsed.success) {
        throw new OutputContractError(agent.name, parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'} ${i.message}`).join('; '));
      }
      audit(attempt, 'SUCCEEDED', startedAt, t0, parsed.data, null);
      runs.appendTrace(runId, 'AGENT_SUCCEEDED', `${agent.name} succeeded on attempt ${attempt}`, agent.name, { attempt, durationMs: Date.now() - t0 });
      return {
        agent: agent.name,
        status: attempt === 1 ? 'SUCCEEDED' : 'RETRIED_SUCCEEDED',
        attempts: attempt,
        degraded: false,
        errors,
        output: parsed.data,
        durationMs: Date.now() - runStarted,
      };
    } catch (err) {
      controller.abort();
      const msg = errorMessage(err);
      errors.push(`attempt ${attempt}: ${msg}`);
      audit(attempt, 'FAILED', startedAt, t0, undefined, msg);
      const willRetry = attempt < retry.maxAttempts;
      runs.appendTrace(runId, 'AGENT_ATTEMPT_FAILED', `${agent.name} attempt ${attempt} failed: ${msg}`, agent.name, { attempt, willRetry });
      if (willRetry) await sleep(retry.baseDelayMs * 2 ** (attempt - 1));
    }
  }
  return fallbackResult(agent, deps, errors, retry.maxAttempts, inputHash, runStarted);
}

function fallbackResult<K extends AgentName>(
  agent: Agent<K>,
  deps: AgentRunDeps,
  errors: string[],
  attempts: number,
  inputHash: string,
  runStarted: number,
): AgentExecutionResult<K> {
  const reason = `failed after ${attempts} attempt(s)`;
  // The fallback itself must honour the contract — if not, that is a bug we want loudly.
  const output = agent.outputSchema.parse(agent.fallback(reason));
  const now = nowIso();
  deps.runs.insertAudit({ runId: deps.runId, agent: agent.name, attempt: attempts, status: 'FALLBACK', inputHash, output, error: errors.at(-1) ?? null, startedAt: now, finishedAt: now, durationMs: 0 });
  deps.runs.appendTrace(deps.runId, 'AGENT_FALLBACK', `${agent.name} exhausted retries — conservative fallback used`, agent.name, { attempts });
  return { agent: agent.name, status: 'FAILED_FALLBACK', attempts, degraded: true, errors, output, durationMs: Date.now() - runStarted };
}

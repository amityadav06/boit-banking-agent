/** Projects a run's trace events into the state of each node of the agent workflow board. */

import type { AgentName, RunStatus, TraceEvent } from '../types';

/** Display order of the agents on the board. */
export const AGENT_ORDER: AgentName[] = ['DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR', 'RECOMMENDATION'];
/** The three agents that run in parallel before the Recommendation agent. */
export const SPECIALISTS: AgentName[] = ['DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR'];

/** Mirrors the backend's ACTIVE_RUN_STATES (kept local so no runtime code crosses the boundary). */
export const isRunActive = (s: RunStatus): boolean => s === 'PENDING' || s === 'ANALYSING' || s === 'RECOMMENDING';

/** Visual state of a workflow node. `retried` = succeeded after a retry (amber); `failed` = fell back (red). */
export type NodeState = 'idle' | 'queued' | 'running' | 'retrying' | 'done' | 'retried' | 'failed';

/** Live state of one agent on the board. */
export interface AgentLiveState {
  agent: AgentName;
  state: NodeState;
  attempt: number;
  /** Most recent narrated step (AGENT_PROGRESS) or failure message. */
  lastStep: string | null;
  /** Latest substantive finding the agent narrated (excludes the explanation-writing step). */
  insight: string | null;
}

/** State of a non-agent stage (policy check, action or human review). */
export interface StageState {
  state: NodeState;
  detail: string | null;
}

/** Everything the workflow board and banner need, derived from the trace. */
export interface RunProgress {
  agents: Record<AgentName, AgentLiveState>;
  supervisor: StageState;
  policy: StageState;
  outcome: StageState;
  latestMessage: string | null;
}

/**
 * Pure projection of the trace into per-node live state. The same function drives both
 * the live view (streamed events) and the replay of a finished run (persisted events).
 */
export function deriveProgress(trace: TraceEvent[], runStatus: RunStatus | null): RunProgress {
  const agents = Object.fromEntries(
    AGENT_ORDER.map((a) => [a, { agent: a, state: 'idle' as NodeState, attempt: 0, lastStep: null, insight: null }]),
  ) as Record<AgentName, AgentLiveState>;
  const supervisor: StageState = { state: trace.length ? 'running' : 'idle', detail: null };
  const policy: StageState = { state: 'idle', detail: null };
  const outcome: StageState = { state: 'idle', detail: null };

  for (const e of trace) {
    const a = e.agent ? agents[e.agent] : null;
    const attempt = typeof e.payload?.attempt === 'number' ? e.payload.attempt : 1;
    switch (e.type) {
      case 'RUN_STARTED':
        supervisor.detail = 'Planning workflow and dispatching specialists';
        break;
      case 'HANDOFF':
        if (a) {
          a.state = 'queued';
          a.lastStep = 'Received hand-off from supervisor';
        }
        supervisor.detail = e.message;
        break;
      case 'AGENT_STARTED':
        if (a) {
          a.state = attempt > 1 ? 'retrying' : 'running';
          a.attempt = attempt;
          a.lastStep = attempt > 1 ? `Retrying (attempt ${attempt})` : 'Starting analysis';
        }
        break;
      case 'AGENT_PROGRESS':
        if (a) {
          a.lastStep = e.message;
          if (!e.message.startsWith('Writing explanation')) a.insight = e.message;
        }
        break;
      case 'AGENT_ATTEMPT_FAILED':
        if (a) {
          a.state = 'retrying';
          a.lastStep = e.message;
        }
        break;
      case 'AGENT_SUCCEEDED':
        if (a) {
          a.state = attempt > 1 ? 'retried' : 'done';
          a.attempt = attempt;
          // Once finished, show what the agent concluded rather than its last activity.
          a.lastStep = a.insight ?? 'Completed';
        }
        break;
      case 'AGENT_FALLBACK':
        if (a) {
          a.state = 'failed';
          a.lastStep = 'Retries exhausted — conservative fallback used';
        }
        break;
      case 'POLICY_EVALUATED':
        policy.state = 'done';
        policy.detail = e.message;
        supervisor.state = 'done';
        break;
      case 'ACTION_EXECUTED':
        outcome.state = 'done';
        outcome.detail = e.message;
        break;
      case 'HUMAN_REVIEW_REQUESTED':
        outcome.state = 'queued';
        outcome.detail = 'Waiting for a human decision';
        break;
      case 'RUN_FAILED':
        supervisor.state = 'failed';
        outcome.state = 'failed';
        outcome.detail = e.message;
        break;
      default:
        break;
    }
  }

  // Policy is "running" once the recommendation exists but before evaluation.
  if (policy.state === 'idle' && ['done', 'retried', 'failed'].includes(agents.RECOMMENDATION.state)) {
    policy.state = 'running';
    policy.detail = 'Evaluating autonomy guardrails';
  }
  if (runStatus && !isRunActive(runStatus) && supervisor.state === 'running') supervisor.state = 'done';

  const last = [...trace].reverse().find((e) => e.type !== 'STATE_TRANSITION');
  return { agents, supervisor, policy, outcome, latestMessage: last?.message ?? null };
}

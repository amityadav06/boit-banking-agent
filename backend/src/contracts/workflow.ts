import { z } from 'zod';
import type { AgentName, AgentOutput, Decision } from './agents.js';
import { AgentNameSchema } from './agents.js';

export const AutonomyModeSchema = z.enum(['HUMAN_APPROVAL_REQUIRED', 'EXCEPTION_ONLY']);
export type AutonomyMode = z.infer<typeof AutonomyModeSchema>;

export const RunStatusSchema = z.enum([
  'PENDING',
  'ANALYSING',
  'RECOMMENDING',
  'AWAITING_HUMAN_REVIEW',
  'COMPLETED',
  'SUPERSEDED',
  'FAILED',
]);
export type RunStatus = z.infer<typeof RunStatusSchema>;

/** Final status of one agent node in a run. */
export const AgentExecutionStatusSchema = z.enum(['SUCCEEDED', 'RETRIED_SUCCEEDED', 'FAILED_FALLBACK']);
export type AgentExecutionStatus = z.infer<typeof AgentExecutionStatusSchema>;

/** Status of a single attempt (one audit row per attempt). */
export const AttemptStatusSchema = z.enum(['SUCCEEDED', 'FAILED', 'FALLBACK']);
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;

export interface AgentExecutionResult<K extends AgentName = AgentName> {
  agent: K;
  status: AgentExecutionStatus;
  attempts: number;
  degraded: boolean;
  errors: string[];
  output: AgentOutput<K>;
  durationMs: number;
}

/** Fault injection — lets a demo / test prove that retry + fallback paths work. */
export const FaultModeSchema = z.enum(['THROW', 'INVALID_OUTPUT', 'TIMEOUT']);
export const FaultPlanSchema = z.object({
  agent: AgentNameSchema,
  mode: FaultModeSchema,
  /** How many leading attempts fail. 1 = transient (recovers on retry); >= maxAttempts = permanent. */
  failAttempts: z.number().int().min(1).max(10),
});
export type FaultPlan = z.infer<typeof FaultPlanSchema>;

export const StartRunRequestSchema = z.object({
  autonomyMode: AutonomyModeSchema,
  faults: z.array(FaultPlanSchema).max(4).optional(),
});
export type StartRunRequest = z.infer<typeof StartRunRequestSchema>;

export const TraceEventTypeSchema = z.enum([
  'RUN_STARTED',
  'STATE_TRANSITION',
  'HANDOFF',
  'AGENT_STARTED',
  'AGENT_PROGRESS',
  'AGENT_ATTEMPT_FAILED',
  'AGENT_SUCCEEDED',
  'AGENT_FALLBACK',
  'POLICY_EVALUATED',
  'ACTION_EXECUTED',
  'HUMAN_REVIEW_REQUESTED',
  'HUMAN_REVIEW_RECORDED',
  'RUN_COMPLETED',
  'RUN_FAILED',
]);
export type TraceEventType = z.infer<typeof TraceEventTypeSchema>;

export interface TraceEvent {
  id: number;
  runId: string;
  seq: number;
  type: TraceEventType;
  agent: AgentName | null;
  message: string;
  payload: Record<string, unknown> | null;
  createdAt: string;
}

/** One audit row — written for every agent attempt. */
export interface AgentAuditRecord {
  id: number;
  runId: string;
  agent: AgentName;
  attempt: number;
  status: AttemptStatus;
  inputHash: string;
  output: unknown;
  error: string | null;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
}

export interface PolicyEvaluation {
  policyVersion: string;
  mode: AutonomyMode;
  autoExecute: boolean;
  reasons: string[];
}

export interface WorkflowRun {
  id: string;
  caseId: string;
  autonomyMode: AutonomyMode;
  status: RunStatus;
  recommendation: AgentOutput<'RECOMMENDATION'> | null;
  policy: PolicyEvaluation | null;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface ActionRecord {
  id: number;
  runId: string;
  caseId: string;
  actionType: ActionType;
  authorizationType: 'AUTONOMY_POLICY' | 'HUMAN';
  authorizedBy: string;
  justification: string;
  executedAt: string;
}

export interface HumanReviewRecord {
  id: number;
  runId: string;
  reviewer: string;
  decision: HumanDecision;
  agreesWithRecommendation: boolean;
  comment: string;
  createdAt: string;
}

export const ActionTypeSchema = z.enum(['APPROVE_ONBOARDING', 'REJECT_ONBOARDING']);
export type ActionType = z.infer<typeof ActionTypeSchema>;

export const HumanDecisionSchema = z.enum(['APPROVE', 'REJECT']);
export type HumanDecision = z.infer<typeof HumanDecisionSchema>;

export const HumanReviewRequestSchema = z.object({
  reviewer: z.string().trim().min(2).max(64),
  decision: HumanDecisionSchema,
  comment: z.string().trim().max(2000).default(''),
});
export type HumanReviewRequest = z.infer<typeof HumanReviewRequestSchema>;

/** Run states in which the workflow is still executing (agents may emit events). */
export const ACTIVE_RUN_STATES: readonly RunStatus[] = ['PENDING', 'ANALYSING', 'RECOMMENDING'];

/** Events that end a live stream: the run has stopped executing (finished, failed or parked for a human). */
export const STREAM_END_EVENTS: readonly TraceEventType[] = ['RUN_COMPLETED', 'RUN_FAILED', 'HUMAN_REVIEW_REQUESTED'];

export const decisionToAction = (d: Exclude<Decision, 'REFER'> | HumanDecision): ActionType =>
  d === 'APPROVE' ? 'APPROVE_ONBOARDING' : 'REJECT_ONBOARDING';

/** Everything the UI needs to render one run. */
export interface RunDetail {
  run: WorkflowRun;
  agentResults: Partial<{ [K in AgentName]: AgentExecutionResult<K> }>;
  audit: AgentAuditRecord[];
  trace: TraceEvent[];
  actions: ActionRecord[];
  reviews: HumanReviewRecord[];
}

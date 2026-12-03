import type {
  ActionType,
  AgentExecutionResult,
  AutonomyMode,
  PolicyEvaluation,
  RecommendationOutput,
  RiskIndicatorOutput,
} from '../contracts/index.js';
import { decisionToAction } from '../contracts/index.js';

/** Recorded on every run and on every automated action, so each decision can be traced to the policy that allowed it. */
export const POLICY_VERSION = 'autonomy-policy/1.0.0';

/** Everything the policy needs to judge whether a recommendation may execute without a human. */
export interface PolicyInput {
  mode: AutonomyMode;
  recommendation: RecommendationOutput;
  agentResults: AgentExecutionResult[];
  riskOutput: RiskIndicatorOutput | null;
  minConfidence: number;
}

/** Guardrail results plus, when automation is allowed, the action to execute. */
export interface PolicyDecision extends PolicyEvaluation {
  /** Present only when autoExecute is true. */
  action: ActionType | null;
}

interface Guardrail {
  id: string;
  passed: boolean;
  description: string;
}

/**
 * Decides whether an AI recommendation may be executed without a human.
 * This is the single, versioned place where autonomy is granted — so increasing
 * autonomy over time is a reviewable policy change, not a code change scattered
 * across agents.
 */
export function evaluateAutonomyPolicy(input: PolicyInput): PolicyDecision {
  const { mode, recommendation: rec } = input;
  const base = { policyVersion: POLICY_VERSION, mode };

  if (mode === 'HUMAN_APPROVAL_REQUIRED') {
    return { ...base, autoExecute: false, action: null, reasons: ['Mode HUMAN_APPROVAL_REQUIRED: every decision needs a human approver'] };
  }

  const degraded = input.agentResults.filter((r) => r.degraded).map((r) => r.agent);
  const guardrails: Guardrail[] = [
    { id: 'G1_NOT_REFERRAL', passed: rec.decision !== 'REFER', description: 'Recommendation is a definitive APPROVE or REJECT' },
    { id: 'G2_NO_DEGRADED_AGENTS', passed: degraded.length === 0, description: degraded.length ? `Degraded agents: ${degraded.join(', ')}` : 'All agents produced genuine output' },
    { id: 'G3_CONFIDENCE', passed: rec.confidence >= input.minConfidence, description: `Confidence ${rec.confidence} vs threshold ${input.minConfidence}` },
    { id: 'G4_NO_EXCEPTIONS', passed: rec.exceptions.length === 0, description: rec.exceptions.length ? `${rec.exceptions.length} exception(s) raised` : 'No exceptions raised' },
    { id: 'G5_REJECT_ONLY_ON_HARD_STOP', passed: rec.decision !== 'REJECT' || rec.hardStop, description: 'Automatic rejection only for non-negotiable hard stops' },
    { id: 'G6_APPROVE_NOT_HIGH_RISK', passed: rec.decision !== 'APPROVE' || (input.riskOutput !== null && input.riskOutput.riskLevel !== 'HIGH' && input.riskOutput.riskLevel !== 'PROHIBITED'), description: 'Automatic approval never for high-risk customers' },
  ];

  const failed = guardrails.filter((g) => !g.passed);
  const autoExecute = failed.length === 0 && rec.decision !== 'REFER';
  const reasons = guardrails.map((g) => `${g.passed ? 'PASS' : 'FAIL'} ${g.id}: ${g.description}`);
  return {
    ...base,
    autoExecute,
    action: autoExecute && rec.decision !== 'REFER' ? decisionToAction(rec.decision) : null,
    reasons,
  };
}

import type { Decision, Finding, RecommendationInput } from '../../contracts/index.js';
import { round2 } from '../../lib/text.js';

/** One rule that contributed to the decision, shown to reviewers as the decision basis. */
export interface BasisEntry {
  rule: string;
  outcome: Decision;
  detail: string;
}

/** Confidence values per outcome. Approval confidence falls as the risk score rises. */
export const CONFIDENCE = {
  HARD_STOP: 0.98,
  REFER: 0.9,
  APPROVE_BASE: 0.97,
  /** Confidence lost per risk-score point on an approval. */
  APPROVE_RISK_PENALTY_PER_POINT: 0.008,
} as const;

/**
 * Deterministic decision table. Rules are evaluated in full (not short-circuited) so
 * the basis lists EVERY reason that contributed — essential for explainability.
 * Precedence: REJECT (hard stop) > REFER > APPROVE.
 */
export function decide(input: RecommendationInput) {
  const { documentCompleteness: docs, identityConsistency: id, riskIndicator: risk } = input;
  const basis: BasisEntry[] = [];
  const exceptions: string[] = [];
  const degradedExceptions: string[] = [];

  const refer = (rule: string, detail: string) => {
    basis.push({ rule, outcome: 'REFER', detail });
    exceptions.push(detail);
  };

  // R1 — non-negotiable hard stop. Only trusted when the risk agent actually ran.
  const hardStop = risk.output.riskLevel === 'PROHIBITED' && !risk.degraded;
  if (hardStop) {
    basis.push({ rule: 'R1_PROHIBITED_RISK', outcome: 'REJECT', detail: 'Sanctions screening returned a confirmed match, so onboarding is prohibited' });
  }

  // R2 — any degraded (fallback) agent output means we cannot rely on automation.
  for (const [label, up] of [
    ['document', docs],
    ['identity', id],
    ['risk', risk],
  ] as const) {
    if (up.degraded) {
      const detail = `The ${label} check could not be completed automatically, so its result can’t be relied on`;
      refer('R2_AGENT_DEGRADED', detail);
      degradedExceptions.push(detail);
    }
  }

  // R3 — documentation.
  if (!docs.degraded && docs.output.status === 'INCOMPLETE') {
    const missing = docs.output.missingRequirements.map((m) => m.toLowerCase());
    refer('R3_DOCUMENTS_INCOMPLETE', `Required documents are missing: ${missing.join(' and ')}`);
  }

  // R4 — identity.
  if (!id.degraded && id.output.status === 'INCONSISTENT') {
    const CRITICAL_LABEL: Record<string, string> = {
      PRIMARY_ID_PRESENT: 'primary ID missing',
      NAME_MATCH: 'name',
      DATE_OF_BIRTH_MATCH: 'date of birth',
      ID_NUMBER_MATCH: 'ID number',
      ID_NOT_EXPIRED: 'ID expired',
      MINIMUM_AGE: 'under minimum age',
    };
    const points = id.output.checks.filter((c) => c.critical && !c.passed).map((c) => CRITICAL_LABEL[c.name] ?? c.name.toLowerCase());
    refer('R4_IDENTITY_INCONSISTENT', `The identity evidence does not match the application on critical points${points.length ? ` (${points.join(', ')})` : ''}`);
  } else if (!id.degraded && id.output.status === 'MINOR_DISCREPANCIES') {
    refer('R4_IDENTITY_MINOR_DISCREPANCIES', 'There are minor differences in the identity details that need confirming');
  }

  // R5 — risk.
  if (!risk.degraded && risk.output.riskLevel === 'HIGH') {
    refer('R5_HIGH_RISK', `The financial-crime risk is high (score ${risk.output.riskScore}/100) and needs enhanced due diligence`);
  }
  if (!risk.degraded && risk.output.riskLevel === 'MEDIUM') {
    basis.push({
      rule: 'R6_MEDIUM_RISK',
      outcome: 'APPROVE',
      detail: `The financial-crime risk is medium (score ${risk.output.riskScore}/100): acceptable with monitoring, but confidence is lower`,
    });
  }

  let decision: Decision;
  let confidence: number;
  if (hardStop) {
    decision = 'REJECT';
    confidence = CONFIDENCE.HARD_STOP;
  } else if (exceptions.length > 0) {
    decision = 'REFER';
    confidence = CONFIDENCE.REFER;
  } else {
    decision = 'APPROVE';
    basis.push({ rule: 'R7_ALL_CHECKS_PASSED', outcome: 'APPROVE', detail: 'Documents are complete, the identity is consistent and the risk is acceptable' });
    confidence = CONFIDENCE.APPROVE_BASE - risk.output.riskScore * CONFIDENCE.APPROVE_RISK_PENALTY_PER_POINT;
  }

  const findings: Finding[] = basis.map((b) => ({
    code: b.rule,
    severity: b.outcome === 'REJECT' ? 'CRITICAL' : b.outcome === 'REFER' ? 'HIGH' : 'INFO',
    message: b.detail,
  }));

  return {
    decision,
    confidence: round2(Math.max(0, Math.min(1, confidence))),
    hardStop,
    basis,
    // A hard-stop rejection is not itself an exception — it is policy working as designed —
    // but degraded agents still are.
    exceptions: hardStop ? degradedExceptions : exceptions,
    findings,
  };
}

import type { Decision, Finding, RecommendationInput } from '../../contracts/index.js';
import { round2 } from '../../lib/text.js';

export interface BasisEntry {
  rule: string;
  outcome: Decision;
  detail: string;
}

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
    basis.push({ rule: 'R1_PROHIBITED_RISK', outcome: 'REJECT', detail: 'Confirmed sanctions match — onboarding prohibited' });
  }

  // R2 — any degraded (fallback) agent output means we cannot rely on automation.
  for (const [label, up] of [
    ['Document completeness', docs],
    ['Identity consistency', id],
    ['Risk indicator', risk],
  ] as const) {
    if (up.degraded) {
      const detail = `${label} agent failed; its result is a conservative fallback`;
      refer('R2_AGENT_DEGRADED', detail);
      degradedExceptions.push(detail);
    }
  }

  // R3 — documentation.
  if (!docs.degraded && docs.output.status === 'INCOMPLETE') {
    refer('R3_DOCUMENTS_INCOMPLETE', `Missing: ${docs.output.missingRequirements.join(', ')}`);
  }

  // R4 — identity.
  if (!id.degraded && id.output.status === 'INCONSISTENT') {
    refer('R4_IDENTITY_INCONSISTENT', 'Critical identity checks failed');
  } else if (!id.degraded && id.output.status === 'MINOR_DISCREPANCIES') {
    refer('R4_IDENTITY_MINOR_DISCREPANCIES', 'Minor identity discrepancies need confirmation');
  }

  // R5 — risk.
  if (!risk.degraded && risk.output.riskLevel === 'HIGH') {
    refer('R5_HIGH_RISK', `High risk (score ${risk.output.riskScore}) requires enhanced due diligence`);
  }
  if (!risk.degraded && risk.output.riskLevel === 'MEDIUM') {
    basis.push({
      rule: 'R6_MEDIUM_RISK',
      outcome: 'APPROVE',
      detail: `Medium risk (score ${risk.output.riskScore}) — acceptable with standard monitoring, reduced confidence`,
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
    basis.push({ rule: 'R7_ALL_CHECKS_PASSED', outcome: 'APPROVE', detail: 'Documents complete, identity consistent, risk acceptable' });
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

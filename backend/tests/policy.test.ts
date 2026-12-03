import { describe, expect, it } from 'vitest';
import { evaluateAutonomyPolicy } from '../src/autonomy/policy.js';
import type { RecommendationOutput } from '../src/contracts/index.js';

const rec = (over: Partial<RecommendationOutput> = {}): RecommendationOutput => ({
  agent: 'RECOMMENDATION',
  decision: 'APPROVE',
  confidence: 0.97,
  hardStop: false,
  basis: [],
  exceptions: [],
  findings: [],
  explanation: 'x',
  ...over,
});
const lowRisk = { agent: 'RISK_INDICATOR' as const, riskLevel: 'LOW' as const, riskScore: 0, factors: [], findings: [], explanation: 'x' };

describe('Autonomy policy', () => {
  it('never auto-executes in HUMAN_APPROVAL_REQUIRED mode', () => {
    const p = evaluateAutonomyPolicy({ mode: 'HUMAN_APPROVAL_REQUIRED', recommendation: rec(), agentResults: [], riskOutput: lowRisk, minConfidence: 0.85 });
    expect(p).toMatchObject({ autoExecute: false, action: null });
  });

  it('auto-approves a confident, clean approval in EXCEPTION_ONLY mode', () => {
    const p = evaluateAutonomyPolicy({ mode: 'EXCEPTION_ONLY', recommendation: rec(), agentResults: [], riskOutput: lowRisk, minConfidence: 0.85 });
    expect(p).toMatchObject({ autoExecute: true, action: 'APPROVE_ONBOARDING' });
  });

  it.each([
    ['referral', rec({ decision: 'REFER' })],
    ['low confidence', rec({ confidence: 0.6 })],
    ['discretionary rejection', rec({ decision: 'REJECT', hardStop: false })],
    ['raised exceptions', rec({ exceptions: ['something odd'] })],
  ])('escalates to a human on %s', (_label, recommendation) => {
    const p = evaluateAutonomyPolicy({ mode: 'EXCEPTION_ONLY', recommendation, agentResults: [], riskOutput: lowRisk, minConfidence: 0.85 });
    expect(p.autoExecute).toBe(false);
    expect(p.reasons.some((r) => r.startsWith('FAIL'))).toBe(true);
  });

  it('allows automatic rejection only for hard stops', () => {
    const p = evaluateAutonomyPolicy({ mode: 'EXCEPTION_ONLY', recommendation: rec({ decision: 'REJECT', hardStop: true, confidence: 0.98 }), agentResults: [], riskOutput: null, minConfidence: 0.85 });
    expect(p).toMatchObject({ autoExecute: true, action: 'REJECT_ONBOARDING' });
  });
});

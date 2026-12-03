import { describe, expect, it } from 'vitest';
import { DocumentCompletenessAgent } from '../../src/agents/documentCompleteness/agent.js';
import { IdentityConsistencyAgent } from '../../src/agents/identityConsistency/agent.js';
import { decide } from '../../src/agents/recommendation/rules.js';
import { RiskIndicatorAgent } from '../../src/agents/riskIndicator/agent.js';
import type { RecommendationInput } from '../../src/contracts/index.js';

const clean = (): RecommendationInput => ({
  caseReference: 'CASE-T',
  documentCompleteness: {
    degraded: false,
    output: { agent: 'DOCUMENT_COMPLETENESS', status: 'COMPLETE', requirements: [], missingRequirements: [], problemDocuments: [], completenessScore: 1, findings: [], explanation: 'ok' },
  },
  identityConsistency: {
    degraded: false,
    output: { agent: 'IDENTITY_CONSISTENCY', status: 'CONSISTENT', checks: [], matchScore: 1, findings: [], explanation: 'ok' },
  },
  riskIndicator: {
    degraded: false,
    output: { agent: 'RISK_INDICATOR', riskLevel: 'LOW', riskScore: 0, factors: [], findings: [], explanation: 'ok' },
  },
});

describe('Recommendation decision table', () => {
  it('approves when every specialist is clear', () => {
    const r = decide(clean());
    expect(r.decision).toBe('APPROVE');
    expect(r.exceptions).toEqual([]);
    expect(r.confidence).toBeGreaterThan(0.9);
  });

  it('rejects as a hard stop on PROHIBITED risk', () => {
    const input = clean();
    input.riskIndicator.output = { ...input.riskIndicator.output, riskLevel: 'PROHIBITED', riskScore: 100 };
    expect(decide(input)).toMatchObject({ decision: 'REJECT', hardStop: true });
  });

  it('never trusts a degraded (fallback) agent: refers instead of approving or rejecting', () => {
    const input = clean();
    input.riskIndicator = { degraded: true, output: new RiskIndicatorAgent().fallback('test') };
    const r = decide(input);
    expect(r.decision).toBe('REFER');
    expect(r.basis.map((b) => b.rule)).toContain('R2_AGENT_DEGRADED');
  });

  it('lists every contributing rule in the basis, not just the first', () => {
    const input = clean();
    input.documentCompleteness = { degraded: false, output: { ...new DocumentCompletenessAgent().fallback('x'), findings: [] } };
    input.identityConsistency = { degraded: false, output: { ...new IdentityConsistencyAgent().fallback('x'), findings: [] } };
    const rules = decide(input).basis.map((b) => b.rule);
    expect(rules).toEqual(expect.arrayContaining(['R3_DOCUMENTS_INCOMPLETE', 'R4_IDENTITY_INCONSISTENT']));
  });

  it('reduces approval confidence for medium risk', () => {
    const input = clean();
    input.riskIndicator.output = { ...input.riskIndicator.output, riskLevel: 'MEDIUM', riskScore: 25 };
    const r = decide(input);
    expect(r.decision).toBe('APPROVE');
    expect(r.confidence).toBeLessThan(0.85);
  });
});

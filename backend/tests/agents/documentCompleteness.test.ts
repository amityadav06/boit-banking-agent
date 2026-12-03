import { describe, expect, it } from 'vitest';
import { assessDocuments, documentIssue } from '../../src/agents/documentCompleteness/rules.js';
import type { DocumentCompletenessInput } from '../../src/contracts/index.js';
import { sample } from '../helpers.js';

const inputFor = (ref: string): DocumentCompletenessInput => {
  const c = sample(ref);
  return {
    customerType: c.customer.customerType,
    productRequested: c.customer.productRequested,
    employmentStatus: c.employment.status,
    expectedMonthlyTurnover: c.riskIndicators.expectedMonthlyTurnover,
    documents: c.documents,
    referenceDate: c.submittedDate,
  };
};

describe('Document completeness rules', () => {
  it('marks a fully documented individual as COMPLETE', () => {
    const r = assessDocuments(inputFor('CASE-1001'));
    expect(r.status).toBe('COMPLETE');
    expect(r.completenessScore).toBe(1);
    expect(r.findings).toHaveLength(0);
  });

  it('detects missing proof of address and an unusable (pending, stale) payslip', () => {
    const r = assessDocuments(inputFor('CASE-1002'));
    expect(r.status).toBe('INCOMPLETE');
    expect(r.missingRequirements).toEqual(['Proof of address', 'Evidence of income']);
    expect(r.problemDocuments.map((p) => p.documentId)).toEqual(['DOC-1002-2']);
  });

  it('requires company registration and source of funds for a high-turnover company', () => {
    const r = assessDocuments(inputFor('CASE-1005'));
    const names = r.requirements.map((q) => q.requirement);
    expect(names).toContain('Company registration');
    expect(names).toContain('Source of funds declaration');
    expect(r.status).toBe('COMPLETE');
  });

  it('treats proof of address older than 90 days as unusable', () => {
    expect(
      documentIssue({ id: 'D', type: 'PROOF_OF_ADDRESS', status: 'VERIFIED', issuedDate: '2026-01-01' }, '2026-06-01'),
    ).toMatch(/older than 90 days/);
  });
});

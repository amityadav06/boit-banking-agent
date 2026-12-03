import { describe, expect, it } from 'vitest';
import { runIdentityChecks, summariseIdentity } from '../../src/agents/identityConsistency/rules.js';
import { scoreRisk } from '../../src/agents/riskIndicator/rules.js';
import type { IdentityConsistencyInput, RiskIndicatorInput } from '../../src/contracts/index.js';
import { sample } from '../helpers.js';

const identityInput = (ref: string): IdentityConsistencyInput => {
  const c = sample(ref);
  return {
    customer: { fullName: c.customer.fullName, dateOfBirth: c.customer.dateOfBirth, nationality: c.customer.nationality },
    identity: c.identity,
    address: { postcode: c.address.postcode, country: c.address.country },
    documents: c.documents,
    referenceDate: c.submittedDate,
  };
};

const riskInput = (ref: string): RiskIndicatorInput => {
  const c = sample(ref);
  return {
    customerType: c.customer.customerType,
    riskIndicators: c.riskIndicators,
    employment: c.employment,
    ...(c.company ? { company: c.company } : {}),
    residenceCountry: c.address.country,
    referenceDate: c.submittedDate,
  };
};

describe('Identity consistency rules', () => {
  it('passes every check for a consistent applicant', () => {
    const { status, matchScore } = summariseIdentity(runIdentityChecks(identityInput('CASE-1001')));
    expect(status).toBe('CONSISTENT');
    expect(matchScore).toBe(1);
  });

  it('flags DOB and document-number mismatches as critical, name typo as minor', () => {
    const checks = runIdentityChecks(identityInput('CASE-1003'));
    const byName = Object.fromEntries(checks.map((c) => [c.name, c]));
    expect(byName.DATE_OF_BIRTH_MATCH).toMatchObject({ passed: false, critical: true });
    expect(byName.ID_NUMBER_MATCH).toMatchObject({ passed: false, critical: true });
    expect(byName.NAME_MATCH).toMatchObject({ passed: false, critical: false });
    expect(byName.ADDRESS_MATCH).toMatchObject({ passed: false });
    expect(summariseIdentity(checks).status).toBe('INCONSISTENT');
  });

  it('does not leak raw PII into check details', () => {
    const details = runIdentityChecks(identityInput('CASE-1003')).map((c) => c.detail).join(' ');
    expect(details).not.toContain('Fakeh');
    expect(details).not.toContain('SYN-P-');
  });
});

describe('Risk indicator rules', () => {
  it('scores a clean profile as LOW', () => {
    expect(scoreRisk(riskInput('CASE-1001'))).toMatchObject({ level: 'LOW', score: 0 });
  });

  it('treats a confirmed sanctions match as PROHIBITED regardless of other factors', () => {
    expect(scoreRisk(riskInput('CASE-1004')).level).toBe('PROHIBITED');
  });

  it('accumulates PEP, country, opaque ownership and new-company factors for CASE-1005', () => {
    const r = scoreRisk(riskInput('CASE-1005'));
    expect(r.factors.map((f) => f.factor).sort()).toEqual(['COUNTRY_RISK_MEDIUM', 'NEWLY_INCORPORATED', 'OPAQUE_OWNERSHIP', 'PEP']);
    expect(r.level).toBe('HIGH');
  });
});

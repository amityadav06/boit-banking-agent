import type { Finding, IdentityCheck, IdentityConsistencyInput } from '../../contracts/index.js';
import { ageOn } from '../../lib/dates.js';
import { levenshtein, normaliseName, normalisePostcode } from '../../lib/text.js';

/** Applicants must be at least this old on the submission date. */
export const MINIMUM_AGE = 18;
/** Names within this edit distance are treated as a minor (likely typographical) discrepancy. */
export const MINOR_NAME_DISTANCE = 2;

/**
 * Cross-checks the declared identity against the evidence in the documents.
 * Check details deliberately avoid echoing raw PII (names, numbers) so they are safe
 * to pass to an LLM and to show in logs.
 */
export function runIdentityChecks(input: IdentityConsistencyInput): IdentityCheck[] {
  const { customer, identity, address, documents, referenceDate } = input;
  const checks: IdentityCheck[] = [];
  const primary = documents.find((d) => d.type === identity.idType);

  checks.push({
    name: 'PRIMARY_ID_PRESENT',
    critical: true,
    passed: primary !== undefined,
    detail: primary ? `Declared ${identity.idType} document supplied` : `No ${identity.idType} document supplied`,
  });

  if (primary) {
    if (primary.nameOnDocument) {
      const distance = levenshtein(normaliseName(primary.nameOnDocument), normaliseName(customer.fullName));
      checks.push({
        name: 'NAME_MATCH',
        critical: distance > MINOR_NAME_DISTANCE,
        passed: distance === 0,
        detail:
          distance === 0
            ? 'Name on the ID matches the application'
            : distance <= MINOR_NAME_DISTANCE
              ? `Name on the ID is spelt slightly differently from the application (${distance} character${distance === 1 ? '' : 's'}, likely a typo)`
              : 'Name on the ID does not match the application',
      });
    }
    if (primary.dateOfBirthOnDocument) {
      const ok = primary.dateOfBirthOnDocument === customer.dateOfBirth;
      checks.push({
        name: 'DATE_OF_BIRTH_MATCH',
        critical: true,
        passed: ok,
        detail: ok ? 'Date of birth on the ID matches the application' : 'Date of birth on the ID does not match the application',
      });
    }
    if (primary.documentNumber) {
      const ok = primary.documentNumber.trim().toUpperCase() === identity.idNumber.trim().toUpperCase();
      checks.push({
        name: 'ID_NUMBER_MATCH',
        critical: true,
        passed: ok,
        detail: ok ? 'ID document number matches the one declared' : 'ID document number differs from the one declared',
      });
    }
  }

  const notExpired = identity.expiryDate >= referenceDate;
  checks.push({
    name: 'ID_NOT_EXPIRED',
    critical: true,
    passed: notExpired,
    detail: notExpired ? 'ID valid at application date' : 'ID expired at application date',
  });

  const age = ageOn(customer.dateOfBirth, referenceDate);
  checks.push({
    name: 'MINIMUM_AGE',
    critical: true,
    passed: age >= MINIMUM_AGE,
    detail: age >= MINIMUM_AGE ? `Applicant meets minimum age of ${MINIMUM_AGE}` : `Applicant is under ${MINIMUM_AGE}`,
  });

  const poa = documents.find((d) => d.type === 'PROOF_OF_ADDRESS' && d.postcodeOnDocument);
  if (poa?.postcodeOnDocument) {
    const ok = normalisePostcode(poa.postcodeOnDocument) === normalisePostcode(address.postcode);
    checks.push({
      name: 'ADDRESS_MATCH',
      critical: false,
      passed: ok,
      detail: ok ? 'Postcode on the proof of address matches the application' : 'Postcode on the proof of address differs from the application',
    });
  }
  return checks;
}

/**
 * Overall status from the individual checks: any failed critical check means INCONSISTENT,
 * only non-critical failures mean MINOR_DISCREPANCIES.
 */
export function summariseIdentity(checks: IdentityCheck[]) {
  const failed = checks.filter((c) => !c.passed);
  const status = failed.some((c) => c.critical)
    ? ('INCONSISTENT' as const)
    : failed.length > 0
      ? ('MINOR_DISCREPANCIES' as const)
      : ('CONSISTENT' as const);
  const findings: Finding[] = failed.map((c) => ({
    code: c.name,
    severity: c.critical ? 'HIGH' : 'MEDIUM',
    message: c.detail,
  }));
  if (!checks.some((c) => c.name === 'ADDRESS_MATCH')) {
    findings.push({ code: 'ADDRESS_NOT_ASSESSED', severity: 'INFO', message: 'No proof of address available to cross-check' });
  }
  return { status, findings, matchScore: checks.length ? (checks.length - failed.length) / checks.length : 0 };
}

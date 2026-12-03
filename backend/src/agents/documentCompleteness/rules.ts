import type {
  DocumentCompletenessInput,
  DocumentType,
  Finding,
  SupportingDocument,
} from '../../contracts/index.js';
import { daysBetween } from '../../lib/dates.js';

/** A document requirement and the document types that can satisfy it. */
export interface Requirement {
  requirement: string;
  acceptedTypes: DocumentType[];
}

/** Dated documents (proof of address, payslips, statements) must be at most this old. */
export const MAX_DOCUMENT_AGE_DAYS = 90;
/** Expected monthly turnover above this requires a document evidencing the source of funds. */
export const SOURCE_OF_FUNDS_TURNOVER_THRESHOLD = 10_000;
const DATED_DOCUMENTS: ReadonlySet<DocumentType> = new Set(['PROOF_OF_ADDRESS', 'PAYSLIP', 'BANK_STATEMENT']);
const PHOTO_ID: DocumentType[] = ['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE'];

/** Which documents does this applicant need? Derived from product, customer type and profile. */
export function requirementsFor(input: DocumentCompletenessInput): Requirement[] {
  const reqs: Requirement[] = [
    { requirement: 'Photo identification', acceptedTypes: PHOTO_ID },
    { requirement: 'Proof of address', acceptedTypes: ['PROOF_OF_ADDRESS'] },
  ];
  if (input.customerType === 'SOLE_TRADER' || input.employmentStatus === 'SELF_EMPLOYED') {
    reqs.push({ requirement: 'Evidence of business income', acceptedTypes: ['BANK_STATEMENT'] });
  } else if (input.employmentStatus === 'EMPLOYED') {
    reqs.push({ requirement: 'Evidence of income', acceptedTypes: ['PAYSLIP', 'BANK_STATEMENT'] });
  }
  if (input.customerType === 'COMPANY') {
    reqs.push({ requirement: 'Company registration', acceptedTypes: ['CERTIFICATE_OF_INCORPORATION'] });
  }
  if (input.expectedMonthlyTurnover > SOURCE_OF_FUNDS_TURNOVER_THRESHOLD) {
    reqs.push({ requirement: 'Source of funds declaration', acceptedTypes: ['SOURCE_OF_FUNDS'] });
  }
  return reqs;
}

/** Returns why a document cannot be relied on, or null if it is usable. */
export function documentIssue(doc: SupportingDocument, referenceDate: string): string | null {
  if (doc.status === 'REJECTED') return 'rejected by document verification';
  if (doc.status === 'EXPIRED' || (doc.expiryDate && doc.expiryDate < referenceDate)) return 'expired';
  if (doc.status === 'PENDING') return 'verification still pending';
  if (DATED_DOCUMENTS.has(doc.type)) {
    if (!doc.issuedDate) return 'issue date missing';
    const age = daysBetween(doc.issuedDate, referenceDate);
    if (age > MAX_DOCUMENT_AGE_DAYS) return `older than ${MAX_DOCUMENT_AGE_DAYS} days (${age} days)`;
  }
  return null;
}

/**
 * Pure rule evaluation: the required documents for this applicant, which are missing, and which
 * provided documents cannot be relied on (unverified, expired or too old).
 */
export function assessDocuments(input: DocumentCompletenessInput) {
  const problemDocuments = input.documents
    .map((d) => ({ doc: d, issue: documentIssue(d, input.referenceDate) }))
    .filter((x): x is { doc: SupportingDocument; issue: string } => x.issue !== null)
    .map(({ doc, issue }) => ({ documentId: doc.id, type: doc.type, issue }));
  const unusable = new Set(problemDocuments.map((p) => p.documentId));
  const usable = input.documents.filter((d) => !unusable.has(d.id));

  const requirements = requirementsFor(input).map((r) => {
    const match = usable.find((d) => r.acceptedTypes.includes(d.type));
    return { ...r, satisfied: match !== undefined, ...(match ? { satisfiedBy: match.id } : {}) };
  });
  const missingRequirements = requirements.filter((r) => !r.satisfied).map((r) => r.requirement);

  const findings: Finding[] = [
    ...missingRequirements.map((m) => ({
      code: 'MISSING_DOCUMENT',
      severity: 'HIGH' as const,
      message: `No usable document satisfies requirement: ${m}`,
    })),
    ...problemDocuments.map((p) => ({
      code: 'DOCUMENT_ISSUE',
      severity: p.issue.startsWith('rejected') ? ('HIGH' as const) : ('MEDIUM' as const),
      message: `${p.type.replace(/_/g, ' ').toLowerCase()} (${p.documentId}) is ${p.issue}`,
      field: `documents.${p.documentId}`,
    })),
  ];

  const satisfied = requirements.filter((r) => r.satisfied).length;
  return {
    status: missingRequirements.length === 0 ? ('COMPLETE' as const) : ('INCOMPLETE' as const),
    requirements,
    missingRequirements,
    problemDocuments,
    completenessScore: requirements.length === 0 ? 1 : satisfied / requirements.length,
    findings,
  };
}

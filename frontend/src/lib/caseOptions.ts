/** Option lists for the case form. Each list is checked against its enum in the contracts. */

import type { DocumentType, OnboardingCaseInput } from '../types';

type Customer = OnboardingCaseInput['customer'];
type Risk = OnboardingCaseInput['riskIndicators'];

/** A value and its display label. */
export interface Option<V extends string> {
  value: V;
  label: string;
}

/** `satisfies Record<…>` makes TypeScript prove every enum member from the contract has a label. */
const toOptions = <V extends string>(labels: Record<V, string>): Option<V>[] =>
  (Object.entries(labels) as Array<[V, string]>).map(([value, label]) => ({ value, label }));

export const CUSTOMER_TYPES = toOptions({
  INDIVIDUAL: 'Individual',
  SOLE_TRADER: 'Sole trader',
  COMPANY: 'Company',
} satisfies Record<Customer['customerType'], string>);

export const PRODUCTS = toOptions({
  CURRENT_ACCOUNT: 'Current account',
  SAVINGS_ACCOUNT: 'Savings account',
  BUSINESS_ACCOUNT: 'Business account',
} satisfies Record<Customer['productRequested'], string>);

export const ID_TYPES = toOptions({
  PASSPORT: 'Passport',
  NATIONAL_ID: 'National ID card',
  DRIVING_LICENCE: 'Driving licence',
} satisfies Record<OnboardingCaseInput['identity']['idType'], string>);

export const EMPLOYMENT_STATUSES = toOptions({
  EMPLOYED: 'Employed',
  SELF_EMPLOYED: 'Self-employed',
  UNEMPLOYED: 'Unemployed',
  RETIRED: 'Retired',
  STUDENT: 'Student',
} satisfies Record<OnboardingCaseInput['employment']['status'], string>);

export const DOCUMENT_TYPE_LABEL = {
  PASSPORT: 'Passport',
  NATIONAL_ID: 'National ID card',
  DRIVING_LICENCE: 'Driving licence',
  PROOF_OF_ADDRESS: 'Proof of address',
  PAYSLIP: 'Payslip',
  BANK_STATEMENT: 'Bank statement',
  CERTIFICATE_OF_INCORPORATION: 'Certificate of incorporation',
  SOURCE_OF_FUNDS: 'Source of funds declaration',
} satisfies Record<DocumentType, string>;
export const DOCUMENT_TYPES = toOptions(DOCUMENT_TYPE_LABEL);

export const DOCUMENT_STATUSES = toOptions({
  VERIFIED: 'Verified',
  PENDING: 'Pending verification',
  REJECTED: 'Rejected',
  EXPIRED: 'Expired',
} satisfies Record<OnboardingCaseInput['documents'][number]['status'], string>);

export const SANCTIONS_RESULTS = toOptions({
  CLEAR: 'Clear',
  POTENTIAL_MATCH: 'Potential match',
  CONFIRMED_MATCH: 'Confirmed match',
} satisfies Record<Risk['sanctionsScreening'], string>);

export const COUNTRY_RISK = toOptions({
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
} satisfies Record<Risk['countryRisk'], string>);

/** Document types that are photo identity documents (show DOB / number / expiry fields). */
export const PHOTO_ID_TYPES: ReadonlySet<DocumentType> = new Set(['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE']);

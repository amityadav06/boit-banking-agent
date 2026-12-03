import type { OnboardingCaseInput, SupportingDocument } from '../types';

/**
 * Generates obviously fictional applicants. Conventions keep data synthetic:
 * IDs start with SYN-, postcodes with ZZ, e-mails use example.test, phone numbers use
 * the reserved drama range.
 */
const FIRST = ['Avery', 'Jordan', 'Morgan', 'Riley', 'Casey', 'Quinn', 'Rowan', 'Skyler', 'Harper', 'Emerson'];
const LAST = ['Testwood', 'Mockley', 'Sampleton', 'Placeholder', 'Fakehurst', 'Dummett', 'Exampleby', 'Prototype', 'Specimen', 'Fictor'];
const STREETS = ['Sample Street', 'Mock Mews', 'Template Terrace', 'Imaginary Road', 'Specimen Square', 'Test Avenue'];
const CITIES = ['Fictionton', 'Demoville', 'Placeholder City', 'Sampleford'];

const pick = <T,>(xs: readonly T[], rnd: () => number): T => xs[Math.floor(rnd() * xs.length)] as T;
const digits = (n: number, rnd: () => number) => Array.from({ length: n }, () => Math.floor(rnd() * 10)).join('');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);
const addYears = (d: Date, years: number) => {
  const c = new Date(d);
  c.setUTCFullYear(c.getUTCFullYear() + years);
  return c;
};

/** A random case reference such as CASE-4821. */
export const newReference = (rnd: () => number = Math.random): string => `CASE-${2000 + Math.floor(rnd() * 7999)}`;

/**
 * A complete, valid individual applicant built only from obviously synthetic values.
 * Pass a seeded `rnd` for reproducible output (used by tests).
 */
export function generateSyntheticCase(rnd: () => number = Math.random, today = new Date()): OnboardingCaseInput {
  const first = pick(FIRST, rnd);
  const last = pick(LAST, rnd);
  const fullName = `${first} ${last}`;
  const dob = iso(new Date(Date.UTC(1965 + Math.floor(rnd() * 35), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28))));
  const idNumber = `SYN-P-${digits(6, rnd)}`;
  const postcode = `ZZ${1 + Math.floor(rnd() * 9)} ${1 + Math.floor(rnd() * 9)}${pick(['AA', 'BB', 'CD', 'XY'], rnd)}`;
  const idExpiry = iso(addYears(today, 3 + Math.floor(rnd() * 6)));
  const reference = newReference(rnd);
  const docPrefix = `DOC-${reference.slice(5)}`;

  return {
    reference,
    synthetic: true,
    submittedDate: iso(today),
    customer: {
      customerType: 'INDIVIDUAL',
      fullName,
      dateOfBirth: dob,
      nationality: 'GB',
      email: `${first}.${last}@example.test`.toLowerCase(),
      phone: `+44 7700 900${digits(3, rnd)}`,
      productRequested: 'CURRENT_ACCOUNT',
    },
    identity: { idType: 'PASSPORT', idNumber, issuingCountry: 'GB', expiryDate: idExpiry },
    address: {
      line1: `${1 + Math.floor(rnd() * 98)} ${pick(STREETS, rnd)}`,
      city: pick(CITIES, rnd),
      postcode,
      country: 'GB',
      yearsAtAddress: 1 + Math.floor(rnd() * 10),
    },
    employment: {
      status: 'EMPLOYED',
      employerName: 'Example Services Ltd',
      occupation: 'Analyst',
      annualIncome: 30_000 + Math.floor(rnd() * 40) * 1000,
      sourceOfFunds: 'Salary',
    },
    documents: [
      {
        id: `${docPrefix}-1`,
        type: 'PASSPORT',
        status: 'VERIFIED',
        issuedDate: iso(addYears(today, -2)),
        expiryDate: idExpiry,
        nameOnDocument: fullName,
        dateOfBirthOnDocument: dob,
        documentNumber: idNumber,
      },
      { id: `${docPrefix}-2`, type: 'PROOF_OF_ADDRESS', status: 'VERIFIED', issuedDate: iso(addDays(today, -20)), nameOnDocument: fullName, postcodeOnDocument: postcode },
      { id: `${docPrefix}-3`, type: 'PAYSLIP', status: 'VERIFIED', issuedDate: iso(addDays(today, -10)), nameOnDocument: fullName },
    ],
    riskIndicators: {
      pepStatus: false,
      sanctionsScreening: 'CLEAR',
      adverseMedia: false,
      countryRisk: 'LOW',
      expectedMonthlyTurnover: 2500,
      cashIntensive: false,
    },
  };
}

/** A new verified proof-of-address entry used by "Add document"; the user changes the type as needed. */
export const emptyDocument = (reference: string, index: number): SupportingDocument => ({
  id: `DOC-${reference.replace(/^CASE-/, '')}-${index}`,
  type: 'PROOF_OF_ADDRESS',
  status: 'VERIFIED',
  issuedDate: new Date().toISOString().slice(0, 10),
});

/** Starting company details when the customer type is switched to Company. */
export const defaultCompany = (): NonNullable<OnboardingCaseInput['company']> => ({
  legalName: 'Example Trading Ltd',
  registrationNumber: `SYN-CO-${Math.floor(1000 + Math.random() * 8999)}`,
  incorporationCountry: 'GB',
  incorporationDate: '2020-01-15',
  industry: 'Professional services',
  beneficialOwners: [{ name: '', ownershipPct: 100, isPep: false }],
});

/** A copy of an existing case under a new reference (document ids follow the new reference). */
export function copyAsNewCase(source: OnboardingCaseInput, rnd: () => number = Math.random): OnboardingCaseInput {
  const copy = structuredClone(source);
  copy.reference = newReference(rnd);
  copy.documents = copy.documents.map((d, i) => ({ ...d, id: `DOC-${copy.reference.slice(5)}-${i + 1}` }));
  return copy;
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Merge an uploaded / partial JSON object onto a complete draft so every form section has
 * something to render. Validation of the result is left to the API (single source of truth).
 */
export function normalizeDraft(input: unknown): OnboardingCaseInput {
  if (!isObject(input)) throw new Error('The file must contain a single JSON object describing one case.');
  const base = generateSyntheticCase();
  const section = <K extends 'customer' | 'identity' | 'address' | 'employment' | 'riskIndicators'>(key: K): OnboardingCaseInput[K] =>
    ({ ...base[key], ...(isObject(input[key]) ? input[key] : {}) }) as OnboardingCaseInput[K];
  return {
    ...base,
    ...(input as Partial<OnboardingCaseInput>),
    customer: section('customer'),
    identity: section('identity'),
    address: section('address'),
    employment: section('employment'),
    riskIndicators: section('riskIndicators'),
    documents: Array.isArray(input.documents) ? (input.documents as SupportingDocument[]) : [],
    ...(isObject(input.company) ? { company: input.company as unknown as NonNullable<OnboardingCaseInput['company']> } : { company: undefined }),
  };
}

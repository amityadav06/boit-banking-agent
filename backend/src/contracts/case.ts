import { z } from 'zod';

/**
 * Onboarding case contract. This is the single source of truth for the shape of a
 * (synthetic) onboarding case, used for API validation, persistence and agent inputs.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');

export const CustomerTypeSchema = z.enum(['INDIVIDUAL', 'SOLE_TRADER', 'COMPANY']);
export const ProductSchema = z.enum(['CURRENT_ACCOUNT', 'SAVINGS_ACCOUNT', 'BUSINESS_ACCOUNT']);

export const DocumentTypeSchema = z.enum([
  'PASSPORT',
  'NATIONAL_ID',
  'DRIVING_LICENCE',
  'PROOF_OF_ADDRESS',
  'PAYSLIP',
  'BANK_STATEMENT',
  'CERTIFICATE_OF_INCORPORATION',
  'SOURCE_OF_FUNDS',
]);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

export const DocumentStatusSchema = z.enum(['VERIFIED', 'PENDING', 'REJECTED', 'EXPIRED']);

export const SupportingDocumentSchema = z.object({
  id: z.string().min(1),
  type: DocumentTypeSchema,
  status: DocumentStatusSchema,
  issuedDate: isoDate.optional(),
  expiryDate: isoDate.optional(),
  nameOnDocument: z.string().optional(),
  dateOfBirthOnDocument: isoDate.optional(),
  documentNumber: z.string().optional(),
  postcodeOnDocument: z.string().optional(),
});
export type SupportingDocument = z.infer<typeof SupportingDocumentSchema>;

export const CustomerProfileSchema = z.object({
  customerType: CustomerTypeSchema,
  fullName: z.string().min(2),
  dateOfBirth: isoDate,
  nationality: z.string().length(2, 'ISO-3166 alpha-2'),
  email: z.string().email(),
  phone: z.string().min(5),
  productRequested: ProductSchema,
});
export type CustomerProfile = z.infer<typeof CustomerProfileSchema>;

export const IdentityDetailsSchema = z.object({
  idType: z.enum(['PASSPORT', 'NATIONAL_ID', 'DRIVING_LICENCE']),
  idNumber: z.string().min(3),
  issuingCountry: z.string().length(2),
  expiryDate: isoDate,
});
export type IdentityDetails = z.infer<typeof IdentityDetailsSchema>;

export const AddressSchema = z.object({
  line1: z.string().min(1),
  line2: z.string().optional(),
  city: z.string().min(1),
  postcode: z.string().min(2),
  country: z.string().length(2),
  yearsAtAddress: z.number().min(0),
});
export type Address = z.infer<typeof AddressSchema>;

export const EmploymentSchema = z.object({
  status: z.enum(['EMPLOYED', 'SELF_EMPLOYED', 'UNEMPLOYED', 'RETIRED', 'STUDENT']),
  employerName: z.string().optional(),
  occupation: z.string().optional(),
  annualIncome: z.number().min(0),
  sourceOfFunds: z.string().min(1),
});
export type Employment = z.infer<typeof EmploymentSchema>;

export const CompanySchema = z.object({
  legalName: z.string().min(1),
  registrationNumber: z.string().min(1),
  incorporationCountry: z.string().length(2),
  incorporationDate: isoDate,
  industry: z.string().min(1),
  beneficialOwners: z
    .array(z.object({ name: z.string().min(1), ownershipPct: z.number().min(0).max(100), isPep: z.boolean() }))
    .min(1),
});
export type Company = z.infer<typeof CompanySchema>;

export const RiskIndicatorsSchema = z.object({
  pepStatus: z.boolean(),
  sanctionsScreening: z.enum(['CLEAR', 'POTENTIAL_MATCH', 'CONFIRMED_MATCH']),
  adverseMedia: z.boolean(),
  countryRisk: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  expectedMonthlyTurnover: z.number().min(0),
  cashIntensive: z.boolean(),
});
export type RiskIndicators = z.infer<typeof RiskIndicatorsSchema>;

/** Payload accepted when creating / uploading a case. */
export const OnboardingCaseInputSchema = z
  .object({
    reference: z.string().regex(/^[A-Z0-9-]{3,32}$/, 'Uppercase letters, digits and dashes'),
    synthetic: z.literal(true, { errorMap: () => ({ message: 'Only synthetic data may be uploaded' }) }),
    /** Application date. Document freshness / expiry is judged against this, not wall-clock time. */
    submittedDate: isoDate,
    customer: CustomerProfileSchema,
    identity: IdentityDetailsSchema,
    address: AddressSchema,
    employment: EmploymentSchema,
    company: CompanySchema.optional(),
    documents: z.array(SupportingDocumentSchema),
    riskIndicators: RiskIndicatorsSchema,
  })
  .superRefine((c, ctx) => {
    if (c.customer.customerType === 'COMPANY' && !c.company) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['company'], message: 'Company details required' });
    }
  });
export type OnboardingCaseInput = z.infer<typeof OnboardingCaseInputSchema>;

export const CaseStatusSchema = z.enum(['NEW', 'IN_REVIEW', 'AWAITING_DECISION', 'APPROVED', 'REJECTED']);
export type CaseStatus = z.infer<typeof CaseStatusSchema>;

export interface OnboardingCase extends OnboardingCaseInput {
  id: string;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CaseSummary {
  id: string;
  reference: string;
  customerName: string;
  customerType: z.infer<typeof CustomerTypeSchema>;
  status: CaseStatus;
  latestRecommendation: 'APPROVE' | 'REJECT' | 'REFER' | null;
  updatedAt: string;
}

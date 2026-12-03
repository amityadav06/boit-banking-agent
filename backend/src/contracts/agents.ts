import { z } from 'zod';
import {
  AddressSchema,
  CompanySchema,
  CustomerProfileSchema,
  CustomerTypeSchema,
  DocumentTypeSchema,
  EmploymentSchema,
  IdentityDetailsSchema,
  ProductSchema,
  RiskIndicatorsSchema,
  SupportingDocumentSchema,
} from './case.js';

/**
 * Typed contracts between agents. Every agent declares an input and output schema;
 * the orchestrator validates both sides of every hand-off against these schemas.
 */

export const AgentNameSchema = z.enum([
  'DOCUMENT_COMPLETENESS',
  'IDENTITY_CONSISTENCY',
  'RISK_INDICATOR',
  'RECOMMENDATION',
]);
export type AgentName = z.infer<typeof AgentNameSchema>;

export const SeveritySchema = z.enum(['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export type Severity = z.infer<typeof SeveritySchema>;

export const FindingSchema = z.object({
  code: z.string().regex(/^[A-Z0-9_]+$/),
  severity: SeveritySchema,
  message: z.string().min(1),
  field: z.string().optional(),
});
export type Finding = z.infer<typeof FindingSchema>;

/** Every agent output carries findings + a human-readable explanation. */
const baseOutput = {
  findings: z.array(FindingSchema),
  explanation: z.string().min(1),
};

// ---------- Document Completeness ----------
export const DocumentCompletenessInputSchema = z.object({
  customerType: CustomerTypeSchema,
  productRequested: ProductSchema,
  employmentStatus: EmploymentSchema.shape.status,
  expectedMonthlyTurnover: z.number().min(0),
  documents: z.array(SupportingDocumentSchema),
  referenceDate: z.string(),
});
export type DocumentCompletenessInput = z.infer<typeof DocumentCompletenessInputSchema>;

export const DocumentCompletenessOutputSchema = z.object({
  agent: z.literal('DOCUMENT_COMPLETENESS'),
  status: z.enum(['COMPLETE', 'INCOMPLETE']),
  requirements: z.array(
    z.object({
      requirement: z.string(),
      acceptedTypes: z.array(DocumentTypeSchema),
      satisfied: z.boolean(),
      satisfiedBy: z.string().optional(),
    }),
  ),
  missingRequirements: z.array(z.string()),
  problemDocuments: z.array(z.object({ documentId: z.string(), type: DocumentTypeSchema, issue: z.string() })),
  completenessScore: z.number().min(0).max(1),
  ...baseOutput,
});
export type DocumentCompletenessOutput = z.infer<typeof DocumentCompletenessOutputSchema>;

// ---------- Identity Consistency ----------
export const IdentityConsistencyInputSchema = z.object({
  customer: CustomerProfileSchema.pick({ fullName: true, dateOfBirth: true, nationality: true }),
  identity: IdentityDetailsSchema,
  address: AddressSchema.pick({ postcode: true, country: true }),
  documents: z.array(SupportingDocumentSchema),
  referenceDate: z.string(),
});
export type IdentityConsistencyInput = z.infer<typeof IdentityConsistencyInputSchema>;

export const IdentityCheckSchema = z.object({
  name: z.string(),
  passed: z.boolean(),
  critical: z.boolean(),
  detail: z.string(),
});
export type IdentityCheck = z.infer<typeof IdentityCheckSchema>;

export const IdentityConsistencyOutputSchema = z.object({
  agent: z.literal('IDENTITY_CONSISTENCY'),
  status: z.enum(['CONSISTENT', 'MINOR_DISCREPANCIES', 'INCONSISTENT']),
  checks: z.array(IdentityCheckSchema),
  matchScore: z.number().min(0).max(1),
  ...baseOutput,
});
export type IdentityConsistencyOutput = z.infer<typeof IdentityConsistencyOutputSchema>;

// ---------- Risk Indicator ----------
export const RiskIndicatorInputSchema = z.object({
  customerType: CustomerTypeSchema,
  riskIndicators: RiskIndicatorsSchema,
  employment: EmploymentSchema,
  company: CompanySchema.optional(),
  residenceCountry: z.string().length(2),
  referenceDate: z.string(),
});
export type RiskIndicatorInput = z.infer<typeof RiskIndicatorInputSchema>;

export const RiskLevelSchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'PROHIBITED']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const RiskIndicatorOutputSchema = z.object({
  agent: z.literal('RISK_INDICATOR'),
  riskLevel: RiskLevelSchema,
  riskScore: z.number().min(0).max(100),
  factors: z.array(z.object({ factor: z.string(), weight: z.number(), detail: z.string() })),
  ...baseOutput,
});
export type RiskIndicatorOutput = z.infer<typeof RiskIndicatorOutputSchema>;

// ---------- Recommendation ----------
/**
 * Upstream results are handed to the Recommendation agent wrapped in an envelope that
 * says whether the result is genuine or a degraded fallback. The recommendation agent
 * must treat degraded inputs conservatively.
 */
const upstream = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({ degraded: z.boolean(), output: schema });

export const RecommendationInputSchema = z.object({
  caseReference: z.string(),
  documentCompleteness: upstream(DocumentCompletenessOutputSchema),
  identityConsistency: upstream(IdentityConsistencyOutputSchema),
  riskIndicator: upstream(RiskIndicatorOutputSchema),
});
export type RecommendationInput = z.infer<typeof RecommendationInputSchema>;

export const DecisionSchema = z.enum(['APPROVE', 'REJECT', 'REFER']);
export type Decision = z.infer<typeof DecisionSchema>;

export const RecommendationOutputSchema = z.object({
  agent: z.literal('RECOMMENDATION'),
  decision: DecisionSchema,
  confidence: z.number().min(0).max(1),
  /** True when the decision is driven by a non-negotiable rule (e.g. confirmed sanctions match). */
  hardStop: z.boolean(),
  /** Ordered list of the rules that fired — the explainable basis of the decision. */
  basis: z.array(z.object({ rule: z.string(), outcome: DecisionSchema, detail: z.string() })),
  exceptions: z.array(z.string()),
  ...baseOutput,
});
export type RecommendationOutput = z.infer<typeof RecommendationOutputSchema>;

/** Compile-time map from agent name to its I/O types — used to type the workflow graph. */
export interface AgentIO {
  DOCUMENT_COMPLETENESS: { input: DocumentCompletenessInput; output: DocumentCompletenessOutput };
  IDENTITY_CONSISTENCY: { input: IdentityConsistencyInput; output: IdentityConsistencyOutput };
  RISK_INDICATOR: { input: RiskIndicatorInput; output: RiskIndicatorOutput };
  RECOMMENDATION: { input: RecommendationInput; output: RecommendationOutput };
}
export type AgentInput<K extends AgentName> = AgentIO[K]['input'];
export type AgentOutput<K extends AgentName> = AgentIO[K]['output'];

/**
 * Display labels and formatters. Labels are typed as `Record<Enum, string>`, so a new enum
 * value in the contracts fails the typecheck until it gets a label.
 */

import type { AgentName, AutonomyMode, CaseStatus, Decision, RunStatus } from '../types';

export const AGENT_LABEL: Record<AgentName, string> = {
  DOCUMENT_COMPLETENESS: 'Document Completeness',
  IDENTITY_CONSISTENCY: 'Identity Consistency',
  RISK_INDICATOR: 'Risk Indicator',
  RECOMMENDATION: 'Recommendation',
};

export const AUTONOMY_LABEL: Record<AutonomyMode, string> = {
  HUMAN_APPROVAL_REQUIRED: 'Human approval required',
  EXCEPTION_ONLY: 'Human review on exception only',
};

export const DECISION_LABEL: Record<Decision, string> = {
  APPROVE: 'Approve',
  REJECT: 'Reject',
  REFER: 'Refer for manual review',
};

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  NEW: 'New',
  IN_REVIEW: 'In review',
  AWAITING_DECISION: 'Awaiting decision',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const RUN_STATUS_LABEL: Record<RunStatus, string> = {
  PENDING: 'Pending',
  ANALYSING: 'Analysing',
  RECOMMENDING: 'Recommending',
  AWAITING_HUMAN_REVIEW: 'Awaiting human review',
  COMPLETED: 'Completed',
  SUPERSEDED: 'Superseded',
  FAILED: 'Failed',
};

/** Badge colour tone (one accent colour plus status colours). */
export type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'accent';

/** APPROVE is green, REJECT red, REFER amber. */
export const decisionTone = (d: Decision): Tone => (d === 'APPROVE' ? 'success' : d === 'REJECT' ? 'danger' : 'warning');

export const caseStatusTone = (s: CaseStatus): Tone =>
  s === 'APPROVED' ? 'success' : s === 'REJECTED' ? 'danger' : s === 'AWAITING_DECISION' ? 'warning' : s === 'IN_REVIEW' ? 'accent' : 'neutral';

/** Short local date and time for timestamps. */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const percent = (n: number): string => `${Math.round(n * 100)}%`;

/** Readable text from an enum code, e.g. PROOF_OF_ADDRESS → "Proof of address". */
export const humanize = (s: string): string => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Human names for the recommendation decision rules (codes stay visible for audit). */
export const RULE_LABEL: Record<string, string> = {
  R0_RECOMMENDATION_UNAVAILABLE: 'Recommendation unavailable',
  R1_PROHIBITED_RISK: 'Sanctions hard stop',
  R2_AGENT_DEGRADED: 'A check could not be completed',
  R3_DOCUMENTS_INCOMPLETE: 'Documents incomplete',
  R4_IDENTITY_INCONSISTENT: 'Identity does not match',
  R4_IDENTITY_MINOR_DISCREPANCIES: 'Minor identity differences',
  R5_HIGH_RISK: 'High risk',
  R6_MEDIUM_RISK: 'Medium risk',
  R7_ALL_CHECKS_PASSED: 'All checks passed',
};

/** Label for a decision rule code, falling back to the humanised code. */
export const ruleLabel = (code: string): string => RULE_LABEL[code] ?? humanize(code);

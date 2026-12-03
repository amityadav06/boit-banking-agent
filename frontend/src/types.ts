/**
 * API types are imported (type-only) from the backend's zod contracts so the frontend
 * and backend can never drift apart. No runtime code crosses the boundary.
 */
export type {
  AgentExecutionResult,
  AgentName,
  AutonomyMode,
  CaseStatus,
  CaseSummary,
  Decision,
  FaultPlan,
  Finding,
  HumanDecision,
  OnboardingCase,
  OnboardingCaseInput,
  DocumentType,
  SupportingDocument,
  RunDetail,
  RunStatus,
  TraceEvent,
  WorkflowRun,
} from '@contracts';

/** An agent's name and one-sentence goal, as returned by GET /agents. */
export interface AgentDescriptor {
  name: import('@contracts').AgentName;
  goal: string;
}

/** Response of GET /agents: agents, workflow graph, policy version and LLM provider. */
export interface AgentsMeta {
  agents: AgentDescriptor[];
  policyVersion: string;
  llmProvider: string;
}

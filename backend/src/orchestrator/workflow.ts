import type { AgentExecutionResult, AgentInput, AgentName, OnboardingCase } from '../contracts/index.js';

export type ResultsMap = Partial<{ [K in AgentName]: AgentExecutionResult<K> }>;

export interface HandoffContext {
  kase: OnboardingCase;
  results: ResultsMap;
}

/**
 * A node in the workflow graph. `selectInput` is the controlled hand-off: each agent
 * receives ONLY the slice of state it needs (least privilege), shaped to its input contract.
 */
export interface WorkflowNode<K extends AgentName> {
  agent: K;
  phase: 'ANALYSING' | 'RECOMMENDING';
  dependsOn: readonly AgentName[];
  selectInput(ctx: HandoffContext): AgentInput<K>;
}

export type AnyWorkflowNode = { [K in AgentName]: WorkflowNode<K> }[AgentName];

export class HandoffError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HandoffError';
  }
}

function requireResult<K extends AgentName>(results: ResultsMap, agent: K): AgentExecutionResult<K> {
  const r = results[agent];
  if (!r) throw new HandoffError(`Hand-off blocked: required upstream result ${agent} is missing`);
  return r as AgentExecutionResult<K>;
}

/**
 * The onboarding review workflow:
 *   three independent specialist agents run in parallel, then the recommendation agent
 *   consolidates their typed outputs.
 */
export const onboardingWorkflow: readonly AnyWorkflowNode[] = [
  {
    agent: 'DOCUMENT_COMPLETENESS',
    phase: 'ANALYSING',
    dependsOn: [],
    selectInput: ({ kase }) => ({
      customerType: kase.customer.customerType,
      productRequested: kase.customer.productRequested,
      employmentStatus: kase.employment.status,
      expectedMonthlyTurnover: kase.riskIndicators.expectedMonthlyTurnover,
      documents: kase.documents,
      referenceDate: kase.submittedDate,
    }),
  },
  {
    agent: 'IDENTITY_CONSISTENCY',
    phase: 'ANALYSING',
    dependsOn: [],
    selectInput: ({ kase }) => ({
      customer: {
        fullName: kase.customer.fullName,
        dateOfBirth: kase.customer.dateOfBirth,
        nationality: kase.customer.nationality,
      },
      identity: kase.identity,
      address: { postcode: kase.address.postcode, country: kase.address.country },
      documents: kase.documents,
      referenceDate: kase.submittedDate,
    }),
  },
  {
    agent: 'RISK_INDICATOR',
    phase: 'ANALYSING',
    dependsOn: [],
    selectInput: ({ kase }) => ({
      customerType: kase.customer.customerType,
      riskIndicators: kase.riskIndicators,
      employment: kase.employment,
      ...(kase.company ? { company: kase.company } : {}),
      residenceCountry: kase.address.country,
      referenceDate: kase.submittedDate,
    }),
  },
  {
    agent: 'RECOMMENDATION',
    phase: 'RECOMMENDING',
    dependsOn: ['DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR'],
    selectInput: ({ kase, results }) => {
      const docs = requireResult(results, 'DOCUMENT_COMPLETENESS');
      const id = requireResult(results, 'IDENTITY_CONSISTENCY');
      const risk = requireResult(results, 'RISK_INDICATOR');
      return {
        caseReference: kase.reference,
        documentCompleteness: { degraded: docs.degraded, output: docs.output },
        identityConsistency: { degraded: id.degraded, output: id.output },
        riskIndicator: { degraded: risk.degraded, output: risk.output },
      };
    },
  },
];

/** Validate the graph once at start-up: unique nodes, known deps, no cycles. */
export function validateWorkflow(nodes: readonly AnyWorkflowNode[]): void {
  const names = new Set(nodes.map((n) => n.agent));
  if (names.size !== nodes.length) throw new Error('Workflow has duplicate nodes');
  for (const n of nodes) {
    for (const d of n.dependsOn) if (!names.has(d)) throw new Error(`${n.agent} depends on unknown node ${d}`);
  }
  const visiting = new Set<AgentName>();
  const done = new Set<AgentName>();
  const byName = new Map(nodes.map((n) => [n.agent, n]));
  const visit = (a: AgentName): void => {
    if (done.has(a)) return;
    if (visiting.has(a)) throw new Error(`Workflow cycle detected at ${a}`);
    visiting.add(a);
    for (const d of byName.get(a)?.dependsOn ?? []) visit(d);
    visiting.delete(a);
    done.add(a);
  };
  nodes.forEach((n) => visit(n.agent));
}

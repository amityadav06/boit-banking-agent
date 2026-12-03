/** Agent registry: the single place where the four agents are instantiated. */

import type { AgentName } from '../contracts/index.js';
import { DocumentCompletenessAgent } from './documentCompleteness/agent.js';
import { IdentityConsistencyAgent } from './identityConsistency/agent.js';
import { RecommendationAgent } from './recommendation/agent.js';
import { RiskIndicatorAgent } from './riskIndicator/agent.js';
import type { AgentDescriptor, AgentRegistry } from './types.js';

export type { Agent, AgentContext, AgentDescriptor, AgentRegistry } from './types.js';

/** One instance of every agent, keyed by name. Agents are stateless, so one registry serves all runs. */
export const createAgentRegistry = (): AgentRegistry => ({
  DOCUMENT_COMPLETENESS: new DocumentCompletenessAgent(),
  IDENTITY_CONSISTENCY: new IdentityConsistencyAgent(),
  RISK_INDICATOR: new RiskIndicatorAgent(),
  RECOMMENDATION: new RecommendationAgent(),
});

/** Name and goal of each agent, as shown in the UI. */
export const describeAgents = (registry: AgentRegistry): AgentDescriptor[] =>
  (Object.keys(registry) as AgentName[]).map((name) => ({ name, goal: registry[name].goal }));

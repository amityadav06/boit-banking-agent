import type { AgentName } from '../contracts/index.js';

/**
 * The LLM is deliberately constrained: it receives the outcome that the RULES already
 * produced plus a list of non-PII facts, and is asked only to phrase an explanation.
 * It can never change a decision, a score or a status.
 */
export interface ExplanationRequest {
  agent: AgentName;
  /** The rule-derived outcome, e.g. "INCOMPLETE" or "REFER". */
  outcome: string;
  /** Short factual statements (already free of raw PII). */
  facts: string[];
}

export interface LLMProvider {
  readonly name: string;
  explain(request: ExplanationRequest, signal?: AbortSignal): Promise<string>;
}

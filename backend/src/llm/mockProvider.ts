import type { ExplanationRequest, LLMProvider } from './types.js';

const AGENT_LABEL: Record<ExplanationRequest['agent'], string> = {
  DOCUMENT_COMPLETENESS: 'Document review',
  IDENTITY_CONSISTENCY: 'Identity review',
  RISK_INDICATOR: 'Risk assessment',
  RECOMMENDATION: 'Overall recommendation',
};

/** Deterministic, offline provider. Default for development, tests and demos. */
export class MockLLMProvider implements LLMProvider {
  readonly name = 'mock';

  explain(request: ExplanationRequest): Promise<string> {
    return Promise.resolve(templateExplanation(request));
  }
}

/** Also used as the safety-net explanation when a real LLM call fails. */
export function templateExplanation({ agent, outcome, facts }: ExplanationRequest): string {
  const label = AGENT_LABEL[agent];
  if (facts.length === 0) return `${label} outcome: ${outcome}. No issues were identified.`;
  const list = facts.slice(0, 6).join('; ');
  const more = facts.length > 6 ? ` (+${facts.length - 6} more)` : '';
  return `${label} outcome: ${outcome}. Basis: ${list}${more}.`;
}

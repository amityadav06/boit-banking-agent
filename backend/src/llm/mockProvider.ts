import type { ExplanationRequest, LLMProvider } from './types.js';

/** Abortable delay used to simulate model latency. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new Error('LLM call aborted'));
      },
      { once: true },
    );
  });
}

const AGENT_LABEL: Record<ExplanationRequest['agent'], string> = {
  DOCUMENT_COMPLETENESS: 'Document review',
  IDENTITY_CONSISTENCY: 'Identity review',
  RISK_INDICATOR: 'Risk assessment',
  RECOMMENDATION: 'Overall recommendation',
};

/**
 * Deterministic, offline provider. Default for development, tests and demos.
 * `latencyMs` simulates real model latency (±30% jitter) so the multi-agent workflow is
 * observable in the UI; tests run with 0. The TEXT is deterministic; only timing varies.
 */
export class MockLLMProvider implements LLMProvider {
  readonly name = 'mock';

  constructor(private readonly latencyMs = 0) {}

  async explain(request: ExplanationRequest, signal?: AbortSignal): Promise<string> {
    const jitter = this.latencyMs * (0.7 + Math.random() * 0.6);
    await delay(Math.round(jitter), signal);
    return templateExplanation(request);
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

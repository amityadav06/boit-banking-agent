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

const MAX_ITEMS = 6;
const sentence = (s: string): string => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/**
 * Deterministic rendering of an explanation in the shared text format
 * (paragraphs, **bold**, "- " bullets). Also the safety net when a real LLM call fails.
 */
export function templateExplanation({ headline, summary, sections = [], nextStep }: ExplanationRequest): string {
  const blocks: string[] = [`**${sentence(headline)}**${summary ? ` ${sentence(summary)}` : ''}`];
  for (const section of sections) {
    if (section.items.length === 0) continue;
    const shown = section.items.slice(0, MAX_ITEMS).map((i) => `- ${sentence(i)}`);
    if (section.items.length > MAX_ITEMS) shown.push(`- …and ${section.items.length - MAX_ITEMS} more.`);
    blocks.push(`**${section.title}:**\n${shown.join('\n')}`);
  }
  if (nextStep) blocks.push(`**Next step:** ${sentence(nextStep)}`);
  return blocks.join('\n\n');
}

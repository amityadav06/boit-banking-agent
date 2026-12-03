import type { ExplanationRequest, LLMProvider } from './types.js';

const SYSTEM_PROMPT = [
  'You write short explanations for a bank onboarding review tool that processes SYNTHETIC test data.',
  'You are given an outcome that was already decided by deterministic rules, and the facts behind it.',
  'Rules: never change, soften or contradict the outcome; use only the facts provided; do not invent data;',
  'do not give financial advice; reply with 2-3 plain sentences and no markdown.',
].join(' ');

interface MessagesResponse {
  content?: Array<{ type: string; text?: string }>;
}

/** Minimal Anthropic Messages API client (no SDK dependency). Used only when LLM_PROVIDER=anthropic. */
export class AnthropicLLMProvider implements LLMProvider {
  readonly name = 'anthropic';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly endpoint = 'https://api.anthropic.com/v1/messages',
  ) {
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is required when LLM_PROVIDER=anthropic');
  }

  async explain(request: ExplanationRequest, signal?: AbortSignal): Promise<string> {
    const res = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: `Agent: ${request.agent}\nOutcome: ${request.outcome}\nFacts:\n${request.facts.map((f) => `- ${f}`).join('\n') || '- none'}`,
          },
        ],
      }),
      ...(signal ? { signal } : {}),
    });
    if (!res.ok) throw new Error(`LLM request failed with HTTP ${res.status}`);
    const body = (await res.json()) as MessagesResponse;
    const text = body.content?.find((c) => c.type === 'text')?.text?.trim();
    if (!text) throw new Error('LLM returned no text');
    return text;
  }
}

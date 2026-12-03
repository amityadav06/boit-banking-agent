import { templateExplanation } from './mockProvider.js';
import type { ExplanationRequest, LLMProvider } from './types.js';

const SYSTEM_PROMPT = [
  'You write explanations for a bank onboarding review tool that processes SYNTHETIC test data.',
  'You receive a conclusion already decided by deterministic rules, with its supporting points.',
  'Rewrite it for a non-technical compliance reviewer in plain, friendly English.',
  'Rules: never change, soften or contradict the conclusion; use only the points provided; do not invent data;',
  'no internal codes; do not give financial advice.',
  'Format: start with ONE bold sentence (**...**) stating the conclusion, then optional short paragraphs and',
  '"- " bullet lists under bold labels such as **Why:** or **Next step:**. Only **bold**, "- " bullets and',
  'blank lines between paragraphs are allowed — no headings, links, tables or HTML. Keep it under 120 words.',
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
            // The deterministic template is a faithful draft; the model only improves the wording.
            content: `Agent: ${request.agent}\nDecided outcome: ${request.outcome}\n\nDraft to rewrite:\n${templateExplanation(request)}`,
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

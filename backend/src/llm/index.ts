import type { Env } from '../config/env.js';
import { AnthropicLLMProvider } from './anthropicProvider.js';
import { MockLLMProvider } from './mockProvider.js';
import type { LLMProvider } from './types.js';

export type { ExplanationRequest, ExplanationSection, LLMProvider } from './types.js';
export { MockLLMProvider, templateExplanation } from './mockProvider.js';

export function createLLMProvider(
  env: Pick<Env, 'LLM_PROVIDER' | 'ANTHROPIC_API_KEY' | 'ANTHROPIC_MODEL' | 'MOCK_LLM_LATENCY_MS'>,
): LLMProvider {
  switch (env.LLM_PROVIDER) {
    case 'anthropic':
      return new AnthropicLLMProvider(env.ANTHROPIC_API_KEY ?? '', env.ANTHROPIC_MODEL);
    case 'mock':
      return new MockLLMProvider(env.MOCK_LLM_LATENCY_MS);
  }
}

/** LLM provider selection. The provider only writes explanations, so switching it never changes a decision. */

import type { Env } from '../config/env.js';
import { AnthropicLLMProvider } from './anthropicProvider.js';
import { MockLLMProvider } from './mockProvider.js';
import type { LLMProvider } from './types.js';

export type { ExplanationRequest, ExplanationSection, LLMProvider } from './types.js';
export { MockLLMProvider, templateExplanation } from './mockProvider.js';

/** Build the provider chosen by `LLM_PROVIDER`. The mock is the default and needs no network or key. */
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

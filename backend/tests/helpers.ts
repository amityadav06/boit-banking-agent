import type { OnboardingCaseInput } from '../src/contracts/index.js';
import { createContainer } from '../src/container.js';
import type { Container } from '../src/container.js';
import { openDatabase } from '../src/db/connection.js';
import { loadSampleCases } from '../src/db/sampleData.js';
import type { LLMProvider } from '../src/llm/index.js';

export function testContainer(overrides: { llm?: LLMProvider; maxAttempts?: number; timeoutMs?: number } = {}): Container {
  const db = openDatabase(':memory:');
  return createContainer(
    db,
    {
      NODE_ENV: 'test',
      LLM_PROVIDER: 'mock',
      ANTHROPIC_API_KEY: undefined,
      ANTHROPIC_MODEL: 'unused',
      MOCK_LLM_LATENCY_MS: 0,
      AGENT_MAX_ATTEMPTS: overrides.maxAttempts ?? 3,
      AGENT_TIMEOUT_MS: overrides.timeoutMs ?? 200,
      AGENT_RETRY_BASE_DELAY_MS: 0,
      AUTO_EXECUTE_MIN_CONFIDENCE: 0.85,
    },
    overrides.llm ? { llm: overrides.llm } : {},
  );
}

const samples = loadSampleCases();

/** Deep copy of a synthetic sample case by reference, e.g. "CASE-1001". */
export function sample(reference: string): OnboardingCaseInput {
  const found = samples.find((s) => s.reference === reference);
  if (!found) throw new Error(`No sample ${reference}`);
  return structuredClone(found);
}

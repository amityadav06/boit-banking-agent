import type { z } from 'zod';
import type { AgentInput, AgentName, AgentOutput } from '../contracts/index.js';
import type { LLMProvider } from '../llm/index.js';

/**
 * What an agent is given at execution time. Note what is NOT here: no repositories,
 * no action executor, no HTTP clients. Agents can reason, explain and narrate their
 * progress; they cannot act.
 */
export interface AgentContext {
  runId: string;
  attempt: number;
  llm: LLMProvider;
  signal: AbortSignal;
  /** Report a human-readable step (written to the trace and streamed to the UI). */
  progress(step: string): void;
}

/**
 * The agent contract. Every agent declares its goal, typed input/output contracts and
 * a conservative fallback used when it cannot produce a valid result.
 */
export interface Agent<K extends AgentName> {
  readonly name: K;
  /** One-sentence statement of what this agent is responsible for. */
  readonly goal: string;
  readonly inputSchema: z.ZodType<AgentInput<K>>;
  readonly outputSchema: z.ZodType<AgentOutput<K>>;
  execute(input: AgentInput<K>, ctx: AgentContext): Promise<AgentOutput<K>>;
  /** Conservative output used after retries are exhausted. Must never imply "all clear". */
  fallback(reason: string): AgentOutput<K>;
}

export type AgentRegistry = { readonly [K in AgentName]: Agent<K> };

/** Metadata exposed to the UI / API for transparency. */
export interface AgentDescriptor {
  name: AgentName;
  goal: string;
}

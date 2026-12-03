import type { ExplanationRequest } from '../llm/index.js';
import { templateExplanation } from '../llm/index.js';
import { logger } from '../lib/logger.js';
import type { AgentContext } from './types.js';

/**
 * Ask the LLM to phrase an explanation. The LLM is non-critical: if it fails we fall back
 * to a deterministic template, so an LLM outage never changes or blocks a decision.
 */
export async function explainSafely(ctx: AgentContext, request: ExplanationRequest): Promise<string> {
  ctx.progress(`Writing explanation with the ${ctx.llm.name} LLM`);
  try {
    return await ctx.llm.explain(request, ctx.signal);
  } catch (err) {
    if (ctx.signal.aborted) throw err; // the agent timed out — let the retry runner handle it
    logger.warn({ err, agent: request.agent, runId: ctx.runId }, 'LLM explanation failed; using template');
    return templateExplanation(request);
  }
}

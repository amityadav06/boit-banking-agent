import type { RecommendationInput, RecommendationOutput } from '../../contracts/index.js';
import { RecommendationInputSchema, RecommendationOutputSchema } from '../../contracts/index.js';
import { explainSafely } from '../explain.js';
import type { Agent, AgentContext } from '../types.js';
import { decide } from './rules.js';

export class RecommendationAgent implements Agent<'RECOMMENDATION'> {
  readonly name = 'RECOMMENDATION' as const;
  readonly goal =
    'Consolidate the specialist agents’ typed findings into a single APPROVE / REJECT / REFER recommendation with an explainable basis.';
  readonly inputSchema = RecommendationInputSchema;
  readonly outputSchema = RecommendationOutputSchema;

  async execute(input: RecommendationInput, ctx: AgentContext): Promise<RecommendationOutput> {
    const result = decide(input);
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: `${result.decision} (confidence ${Math.round(result.confidence * 100)}%)`,
      facts: result.basis.map((b) => `${b.rule}: ${b.detail}`),
    });
    return { agent: this.name, ...result, explanation };
  }

  fallback(reason: string): RecommendationOutput {
    return {
      agent: this.name,
      decision: 'REFER',
      confidence: 0,
      hardStop: false,
      basis: [{ rule: 'R0_RECOMMENDATION_UNAVAILABLE', outcome: 'REFER', detail: 'Recommendation agent failed' }],
      exceptions: [`Recommendation could not be produced automatically: ${reason}`],
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Recommendation unavailable: ${reason}` }],
      explanation: 'No automated recommendation could be produced; the case is referred for manual review.',
    };
  }
}

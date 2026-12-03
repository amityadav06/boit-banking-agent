/**
 * Recommendation agent: combines the three specialist outputs into APPROVE / REJECT / REFER.
 * The decision table lives in `rules.ts`; the LLM only phrases the explanation. It recommends,
 * it never acts: execution is decided by the autonomy policy and done by the ActionExecutor.
 */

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
    const degraded = [input.documentCompleteness, input.identityConsistency, input.riskIndicator].filter((u) => u.degraded).length;
    ctx.progress(`Consolidating 3 specialist outputs${degraded ? ` (${degraded} degraded — treated conservatively)` : ''}`);
    const result = decide(input);
    const label = { APPROVE: 'Approve', REJECT: 'Reject', REFER: 'Refer for manual review' }[result.decision];
    ctx.progress(`Concluded: ${label} (weighed ${result.basis.length} decision rule${result.basis.length === 1 ? '' : 's'})`);
    const pct = `${Math.round(result.confidence * 100)}%`;
    const riskLevel = input.riskIndicator.output.riskLevel.toLowerCase();
    const mediumRisk = result.basis.some((b) => b.rule === 'R6_MEDIUM_RISK');
    const content =
      result.decision === 'APPROVE'
        ? {
            headline: mediumRisk ? 'The application can be approved, with standard monitoring' : 'The application meets every onboarding check',
            summary: `Documents are complete, the identity is consistent and the risk is ${riskLevel} (confidence ${pct})`,
            sections: mediumRisk ? [{ title: 'Points to note', items: result.basis.filter((b) => b.rule === 'R6_MEDIUM_RISK').map((b) => b.detail) }] : [],
            nextStep: 'Open the account and apply standard ongoing monitoring',
          }
        : result.decision === 'REJECT'
          ? {
              headline: 'The application should be declined because sanctions screening returned a confirmed match',
              summary: `This is a non-negotiable rule, so no other factor can offset it (confidence ${pct})`,
              sections: result.exceptions.length ? [{ title: 'Also note', items: result.exceptions }] : [],
              nextStep: 'Decline the application and escalate under the sanctions procedure',
            }
          : {
              headline: `${result.exceptions.length === 1 ? 'One issue needs' : `${result.exceptions.length} issues need`} a reviewer’s judgement before a decision`,
              sections: [{ title: 'Why it was referred', items: result.exceptions }],
              nextStep: 'A reviewer should resolve the points above, then approve or reject',
            };
    const explanation = await explainSafely(ctx, { agent: this.name, outcome: result.decision, ...content });
    return { agent: this.name, ...result, explanation };
  }

  /** Used when every attempt fails: REFER, so a person decides. */
  fallback(reason: string): RecommendationOutput {
    return {
      agent: this.name,
      decision: 'REFER',
      confidence: 0,
      hardStop: false,
      basis: [{ rule: 'R0_RECOMMENDATION_UNAVAILABLE', outcome: 'REFER', detail: 'The recommendation agent could not produce a result' }],
      exceptions: [`Recommendation could not be produced automatically: ${reason}`],
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Recommendation unavailable: ${reason}` }],
      explanation:
        '**No automated recommendation could be produced.** The case is referred so a reviewer can assess it directly.\n\n**Next step:** A reviewer should review the specialist findings and decide.',
    };
  }
}

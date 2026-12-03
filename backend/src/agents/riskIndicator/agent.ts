/**
 * Risk Indicator agent: scores financial-crime risk from screening results and profile indicators.
 * The weighted scoring lives in `rules.ts`; the LLM only phrases the explanation.
 */

import type { RiskIndicatorInput, RiskIndicatorOutput } from '../../contracts/index.js';
import { RiskIndicatorInputSchema, RiskIndicatorOutputSchema } from '../../contracts/index.js';
import { explainSafely } from '../explain.js';
import type { Agent, AgentContext } from '../types.js';
import { riskFindings, scoreRisk } from './rules.js';

export class RiskIndicatorAgent implements Agent<'RISK_INDICATOR'> {
  readonly name = 'RISK_INDICATOR' as const;
  readonly goal =
    'Assess financial-crime risk from screening results and profile indicators, producing an explainable risk score and level.';
  readonly inputSchema = RiskIndicatorInputSchema;
  readonly outputSchema = RiskIndicatorOutputSchema;

  async execute(input: RiskIndicatorInput, ctx: AgentContext): Promise<RiskIndicatorOutput> {
    ctx.progress('Evaluating sanctions, PEP, adverse media, country and activity indicators');
    const { level, score, factors } = scoreRisk(input);
    ctx.progress(`${factors.length} risk factor(s) identified → score ${score}/100 (${level})`);
    const findings = riskFindings(factors);
    const headline =
      level === 'PROHIBITED'
        ? 'Onboarding is prohibited: sanctions screening returned a confirmed match'
        : `${level.charAt(0)}${level.slice(1).toLowerCase()} financial-crime risk (score ${score}/100)`;
    const nextStep = {
      LOW: undefined,
      MEDIUM: 'Standard ongoing monitoring is advised',
      HIGH: 'Carry out enhanced due diligence before any decision',
      PROHIBITED: 'Do not onboard; escalate under the sanctions procedure',
    }[level];
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: `${level} (score ${score}/100)`,
      headline,
      ...(factors.length === 0 ? { summary: 'No risk indicators were found' } : {}),
      sections: [
        {
          title: level === 'PROHIBITED' ? 'Reason' : 'Risk factors',
          items: factors.map((f) => (level === 'PROHIBITED' ? f.detail : `${f.detail} (+${f.weight} points)`)),
        },
      ],
      ...(nextStep ? { nextStep } : {}),
    });
    return { agent: this.name, riskLevel: level, riskScore: score, factors, findings, explanation };
  }

  /** Used when every attempt fails: assume HIGH risk so the case cannot be auto-approved. */
  fallback(reason: string): RiskIndicatorOutput {
    return {
      agent: this.name,
      riskLevel: 'HIGH',
      riskScore: 99,
      factors: [],
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Risk assessment unavailable: ${reason}` }],
      explanation:
        '**Risk could not be assessed automatically.** The case is treated as high risk until a person reviews the screening results.',
    };
  }
}

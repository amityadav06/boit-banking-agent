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
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: `${level} risk (score ${score}/100)`,
      facts: factors.map((f) => `${f.detail} (+${f.weight})`),
    });
    return { agent: this.name, riskLevel: level, riskScore: score, factors, findings, explanation };
  }

  fallback(reason: string): RiskIndicatorOutput {
    return {
      agent: this.name,
      riskLevel: 'HIGH',
      riskScore: 99,
      factors: [],
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Risk assessment unavailable: ${reason}` }],
      explanation: 'Risk could not be assessed automatically; treated as high risk pending manual review.',
    };
  }
}

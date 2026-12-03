import type { IdentityConsistencyInput, IdentityConsistencyOutput } from '../../contracts/index.js';
import { IdentityConsistencyInputSchema, IdentityConsistencyOutputSchema } from '../../contracts/index.js';
import { round2 } from '../../lib/text.js';
import { explainSafely } from '../explain.js';
import type { Agent, AgentContext } from '../types.js';
import { runIdentityChecks, summariseIdentity } from './rules.js';

export class IdentityConsistencyAgent implements Agent<'IDENTITY_CONSISTENCY'> {
  readonly name = 'IDENTITY_CONSISTENCY' as const;
  readonly goal =
    'Verify that the declared identity (name, date of birth, ID number, address) is consistent with the identity evidence supplied.';
  readonly inputSchema = IdentityConsistencyInputSchema;
  readonly outputSchema = IdentityConsistencyOutputSchema;

  async execute(input: IdentityConsistencyInput, ctx: AgentContext): Promise<IdentityConsistencyOutput> {
    ctx.progress(`Cross-checking declared ${input.identity.idType.toLowerCase().replace('_', ' ')} details against ${input.documents.length} document(s)`);
    const checks = runIdentityChecks(input);
    const { status, findings, matchScore } = summariseIdentity(checks);
    ctx.progress(`${checks.filter((c) => c.passed).length}/${checks.length} identity checks passed → ${status}`);
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: status,
      facts: [`${checks.filter((c) => c.passed).length} of ${checks.length} checks passed`, ...findings.map((f) => f.message)],
    });
    return { agent: this.name, status, checks, matchScore: round2(matchScore), findings, explanation };
  }

  fallback(reason: string): IdentityConsistencyOutput {
    return {
      agent: this.name,
      status: 'INCONSISTENT',
      checks: [],
      matchScore: 0,
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Identity review unavailable: ${reason}` }],
      explanation: 'Identity consistency could not be verified automatically; treated as unverified pending manual review.',
    };
  }
}

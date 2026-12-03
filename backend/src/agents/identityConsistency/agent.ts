/**
 * Identity Consistency agent: compares the declared identity with the identity evidence.
 * The checks live in `rules.ts`; the LLM only phrases the explanation.
 */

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
    const passed = checks.filter((c) => c.passed).length;
    const failed = checks.filter((c) => !c.passed);
    const headline = {
      CONSISTENT: 'The applicant’s identity is consistent across the evidence',
      MINOR_DISCREPANCIES: 'The identity mostly matches, with minor differences to confirm',
      INCONSISTENT: 'The applicant’s identity could not be confirmed',
    }[status];
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: status,
      headline,
      summary: passed === checks.length ? `All ${checks.length} identity checks passed` : `${passed} of ${checks.length} identity checks passed`,
      sections: [
        { title: 'Critical issues', items: failed.filter((c) => c.critical).map((c) => c.detail) },
        { title: 'Minor issues', items: failed.filter((c) => !c.critical).map((c) => c.detail) },
      ],
      ...(status === 'CONSISTENT' ? {} : { nextStep: 'Verify the identity details with the applicant before deciding' }),
    });
    return { agent: this.name, status, checks, matchScore: round2(matchScore), findings, explanation };
  }

  /** Used when every attempt fails: assume inconsistent so a person verifies the identity. */
  fallback(reason: string): IdentityConsistencyOutput {
    return {
      agent: this.name,
      status: 'INCONSISTENT',
      checks: [],
      matchScore: 0,
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Identity review unavailable: ${reason}` }],
      explanation:
        '**Identity could not be verified automatically.** It is treated as unverified until a person checks the evidence.',
    };
  }
}

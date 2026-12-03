/**
 * Document Completeness agent: works out which documents this applicant needs and whether each
 * requirement is met. The decision comes from `rules.ts`; the LLM only phrases the explanation.
 */

import type { DocumentCompletenessInput, DocumentCompletenessOutput } from '../../contracts/index.js';
import { DocumentCompletenessInputSchema, DocumentCompletenessOutputSchema } from '../../contracts/index.js';
import { humanizeCode, plural, round2 } from '../../lib/text.js';
import { explainSafely } from '../explain.js';
import type { Agent, AgentContext } from '../types.js';
import { assessDocuments } from './rules.js';

export class DocumentCompletenessAgent implements Agent<'DOCUMENT_COMPLETENESS'> {
  readonly name = 'DOCUMENT_COMPLETENESS' as const;
  readonly goal =
    'Determine which supporting documents this applicant must provide and whether each requirement is met by a valid, current, verified document.';
  readonly inputSchema = DocumentCompletenessInputSchema;
  readonly outputSchema = DocumentCompletenessOutputSchema;

  async execute(input: DocumentCompletenessInput, ctx: AgentContext): Promise<DocumentCompletenessOutput> {
    ctx.progress(`Determining required documents for a ${input.customerType.toLowerCase().replace('_', ' ')} applying for ${input.productRequested.toLowerCase().replace('_', ' ')}`);
    const result = assessDocuments(input);
    ctx.progress(
      `Checked ${input.documents.length} document(s) against ${result.requirements.length} requirement(s): ${result.missingRequirements.length} missing, ${result.problemDocuments.length} with issues`,
    );
    const total = result.requirements.length;
    const unmet = result.missingRequirements.length;
    const complete = result.status === 'COMPLETE';
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: result.status,
      headline: complete
        ? `All ${plural(total, 'required document')} are in place`
        : `${unmet} of ${plural(total, 'document requirement')} ${unmet === 1 ? 'is' : 'are'} not met`,
      ...(complete ? { summary: 'Each requirement is covered by a verified, in-date document' } : {}),
      sections: [
        { title: 'Missing', items: result.missingRequirements },
        {
          title: 'Documents that cannot be relied on',
          items: result.problemDocuments.map((p) => `${humanizeCode(p.type)} (${p.documentId}) is ${p.issue}`),
        },
      ],
      ...(complete ? {} : { nextStep: 'Ask the applicant for the missing or replacement documents' }),
    });
    return { agent: this.name, ...result, completenessScore: round2(result.completenessScore), explanation };
  }

  /** Used when every attempt fails: assume incomplete so the case is referred, never passed. */
  fallback(reason: string): DocumentCompletenessOutput {
    return {
      agent: this.name,
      status: 'INCOMPLETE',
      requirements: [],
      missingRequirements: ['Document review could not be completed'],
      problemDocuments: [],
      completenessScore: 0,
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Document review unavailable: ${reason}` }],
      explanation:
        '**Document review could not be completed automatically.** The case is treated as incomplete until a person checks the documents.',
    };
  }
}

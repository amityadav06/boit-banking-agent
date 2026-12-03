import type { DocumentCompletenessInput, DocumentCompletenessOutput } from '../../contracts/index.js';
import { DocumentCompletenessInputSchema, DocumentCompletenessOutputSchema } from '../../contracts/index.js';
import { round2 } from '../../lib/text.js';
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
    const explanation = await explainSafely(ctx, {
      agent: this.name,
      outcome: result.status,
      facts: [
        `${result.requirements.filter((r) => r.satisfied).length} of ${result.requirements.length} requirements satisfied`,
        ...result.findings.map((f) => f.message),
      ],
    });
    return { agent: this.name, ...result, completenessScore: round2(result.completenessScore), explanation };
  }

  fallback(reason: string): DocumentCompletenessOutput {
    return {
      agent: this.name,
      status: 'INCOMPLETE',
      requirements: [],
      missingRequirements: ['Document review could not be completed'],
      problemDocuments: [],
      completenessScore: 0,
      findings: [{ code: 'AGENT_UNAVAILABLE', severity: 'CRITICAL', message: `Document review unavailable: ${reason}` }],
      explanation: 'Document completeness could not be assessed automatically; treated as incomplete pending manual review.',
    };
  }
}

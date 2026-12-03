import { describe, expect, it } from 'vitest';
import { templateExplanation } from '../src/llm/index.js';
import { sample, testContainer } from './helpers.js';

describe('Explanation format', () => {
  it('renders a bold headline, titled bullet sections and a next step, skipping empty sections', () => {
    const text = templateExplanation({
      agent: 'DOCUMENT_COMPLETENESS',
      outcome: 'INCOMPLETE',
      headline: '1 of 3 document requirements is not met',
      sections: [
        { title: 'Missing', items: ['Proof of address'] },
        { title: 'Documents that cannot be relied on', items: [] },
      ],
      nextStep: 'Ask the applicant for the missing documents',
    });
    expect(text).toBe(
      '**1 of 3 document requirements is not met.**\n\n**Missing:**\n- Proof of address.\n\n**Next step:** Ask the applicant for the missing documents.',
    );
  });

  it('produces plain-language explanations without internal rule codes', async () => {
    const c = testContainer();
    for (const ref of ['CASE-1001', 'CASE-1002', 'CASE-1004']) {
      const kase = c.repos.cases.create(sample(ref));
      const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'HUMAN_APPROVAL_REQUIRED' });
      for (const r of Object.values(d.agentResults)) {
        expect(r?.output.explanation).toMatch(/^\*\*[^*]+\*\*/);
        expect(r?.output.explanation).not.toMatch(/\bR\d_[A-Z_]+/);
      }
    }
  });
});

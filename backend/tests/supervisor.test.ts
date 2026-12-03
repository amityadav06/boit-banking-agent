import { describe, expect, it } from 'vitest';
import type { LLMProvider } from '../src/llm/index.js';
import { sha256 } from '../src/lib/hash.js';
import { assertTransition } from '../src/orchestrator/stateMachine.js';
import { sample, testContainer } from './helpers.js';

describe('Supervisor workflow (integration, in-memory SQLite)', () => {
  it('auto-approves a clean case in EXCEPTION_ONLY mode and records the action against the policy', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'EXCEPTION_ONLY' });

    expect(d.run.status).toBe('COMPLETED');
    expect(d.run.recommendation?.decision).toBe('APPROVE');
    expect(d.actions).toHaveLength(1);
    expect(d.actions[0]).toMatchObject({ actionType: 'APPROVE_ONBOARDING', authorizationType: 'AUTONOMY_POLICY' });
    expect(c.repos.cases.findById(kase.id)?.status).toBe('APPROVED');
  });

  it('parks the same case for a human in HUMAN_APPROVAL_REQUIRED mode, executing nothing', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'HUMAN_APPROVAL_REQUIRED' });

    expect(d.run.status).toBe('AWAITING_HUMAN_REVIEW');
    expect(d.actions).toHaveLength(0);
    expect(c.repos.cases.findById(kase.id)?.status).toBe('AWAITING_DECISION');

    const after = c.supervisor.recordHumanReview(d.run.id, { reviewer: 'Reviewer T', decision: 'APPROVE', comment: '' });
    expect(after.run.status).toBe('COMPLETED');
    expect(after.actions[0]).toMatchObject({ authorizationType: 'HUMAN', authorizedBy: 'Reviewer T' });
  });

  it('runs the three specialists before the recommendation (controlled hand-off order)', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1002'));
    const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'EXCEPTION_ONLY' });
    const handoffs = d.trace.filter((t) => t.type === 'HANDOFF').map((t) => t.agent);
    expect(handoffs.at(-1)).toBe('RECOMMENDATION');
    expect(new Set(handoffs.slice(0, 3))).toEqual(new Set(['DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR']));
    expect(d.run.recommendation?.decision).toBe('REFER');
  });

  it('recovers from a transient failure by retrying (amber) and audits every attempt', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const d = await c.supervisor.startRun(kase.id, {
      autonomyMode: 'EXCEPTION_ONLY',
      faults: [{ agent: 'IDENTITY_CONSISTENCY', mode: 'INVALID_OUTPUT', failAttempts: 1 }],
    });

    expect(d.agentResults.IDENTITY_CONSISTENCY).toMatchObject({ status: 'RETRIED_SUCCEEDED', attempts: 2, degraded: false });
    const idAudit = d.audit.filter((a) => a.agent === 'IDENTITY_CONSISTENCY');
    expect(idAudit.map((a) => a.status)).toEqual(['FAILED', 'SUCCEEDED']);
    expect(idAudit[0]?.error).toMatch(/violating its contract/);
    // Same input on both attempts → same hash.
    expect(new Set(idAudit.map((a) => a.inputHash)).size).toBe(1);
    expect(d.run.status).toBe('COMPLETED');
  });

  it('degrades gracefully on permanent failure: fallback output, REFER, no action executed', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const d = await c.supervisor.startRun(kase.id, {
      autonomyMode: 'EXCEPTION_ONLY',
      faults: [{ agent: 'RISK_INDICATOR', mode: 'THROW', failAttempts: 10 }],
    });

    expect(d.agentResults.RISK_INDICATOR).toMatchObject({ status: 'FAILED_FALLBACK', attempts: 3, degraded: true });
    expect(d.run.recommendation?.decision).toBe('REFER');
    expect(d.run.policy?.autoExecute).toBe(false);
    expect(d.run.status).toBe('AWAITING_HUMAN_REVIEW');
    expect(d.actions).toHaveLength(0);
    expect(d.audit.filter((a) => a.agent === 'RISK_INDICATOR').map((a) => a.status)).toEqual(['FAILED', 'FAILED', 'FAILED', 'FALLBACK']);
  });

  it('enforces per-attempt timeouts', async () => {
    const c = testContainer({ timeoutMs: 50, maxAttempts: 2 });
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const d = await c.supervisor.startRun(kase.id, {
      autonomyMode: 'EXCEPTION_ONLY',
      faults: [{ agent: 'DOCUMENT_COMPLETENESS', mode: 'TIMEOUT', failAttempts: 1 }],
    });
    expect(d.agentResults.DOCUMENT_COMPLETENESS?.status).toBe('RETRIED_SUCCEEDED');
    expect(d.audit.find((a) => a.agent === 'DOCUMENT_COMPLETENESS')?.error).toMatch(/Timed out/);
  });

  it('keeps the decision rule-based when the LLM is down (template explanation)', async () => {
    const broken: LLMProvider = { name: 'broken', explain: () => Promise.reject(new Error('LLM outage')) };
    const c = testContainer({ llm: broken });
    const kase = c.repos.cases.create(sample('CASE-1004'));
    const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'EXCEPTION_ONLY' });
    expect(d.run.recommendation).toMatchObject({ decision: 'REJECT', hardStop: true });
    expect(d.run.recommendation?.explanation).toMatch(/^\*\*The application should be declined.*sanctions/);
    expect(d.agentResults.RECOMMENDATION?.status).toBe('SUCCEEDED');
  });

  it('writes an audit row with a reproducible input hash for every agent', async () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1006'));
    const d = await c.supervisor.startRun(kase.id, { autonomyMode: 'EXCEPTION_ONLY' });
    expect(d.audit).toHaveLength(4);
    for (const a of d.audit) {
      expect(a.inputHash).toMatch(/^[a-f0-9]{64}$/);
      expect(a.output).not.toBeNull();
    }
    expect(sha256({ b: 1, a: 2 })).toBe(sha256({ a: 2, b: 1 }));
  });

  it('fails runs interrupted by a restart and releases the case, without executing anything', () => {
    const c = testContainer();
    const kase = c.repos.cases.create(sample('CASE-1001'));
    const run = c.repos.runs.create('interrupted-run', kase.id, 'EXCEPTION_ONLY');
    c.repos.runs.updateStatus(run.id, 'ANALYSING');
    c.repos.cases.updateStatus(kase.id, 'IN_REVIEW');

    expect(c.supervisor.recoverInterruptedRuns()).toBe(1);
    expect(c.repos.runs.findById(run.id)?.status).toBe('FAILED');
    expect(c.repos.cases.findById(kase.id)?.status).toBe('NEW');
    expect(c.repos.actions.findActionByCase(kase.id)).toBeNull();
  });

  it('rejects invalid state transitions', () => {
    expect(() => assertTransition('COMPLETED', 'ANALYSING')).toThrow(/Invalid run transition/);
  });
});

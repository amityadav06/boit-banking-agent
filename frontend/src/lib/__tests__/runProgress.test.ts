import { describe, expect, it } from 'vitest';
import type { TraceEvent } from '../../types';
import { deriveProgress } from '../runProgress';

let seq = 0;
const ev = (type: TraceEvent['type'], agent: TraceEvent['agent'] = null, message: string = type, payload: TraceEvent['payload'] = null): TraceEvent => ({
  id: ++seq,
  runId: 'r',
  seq,
  type,
  agent,
  message,
  payload,
  createdAt: '2026-01-01T00:00:00Z',
});

describe('deriveProgress', () => {
  it('tracks an agent from hand-off through narrated work to completion', () => {
    const trace = [
      ev('RUN_STARTED'),
      ev('HANDOFF', 'RISK_INDICATOR'),
      ev('AGENT_STARTED', 'RISK_INDICATOR', 'start', { attempt: 1 }),
      ev('AGENT_PROGRESS', 'RISK_INDICATOR', '2 risk factor(s) identified'),
      ev('AGENT_PROGRESS', 'RISK_INDICATOR', 'Writing explanation with the mock LLM'),
    ];
    const live = deriveProgress(trace, 'ANALYSING');
    expect(live.agents.RISK_INDICATOR).toMatchObject({ state: 'running', lastStep: 'Writing explanation with the mock LLM' });
    expect(live.agents.DOCUMENT_COMPLETENESS.state).toBe('idle');

    const done = deriveProgress([...trace, ev('AGENT_SUCCEEDED', 'RISK_INDICATOR', 'ok', { attempt: 1 })], 'ANALYSING');
    // After completion the node shows the agent's conclusion, not its last activity.
    expect(done.agents.RISK_INDICATOR).toMatchObject({ state: 'done', lastStep: '2 risk factor(s) identified' });
  });

  it('distinguishes retried (amber) from failed-with-fallback (red)', () => {
    const p = deriveProgress(
      [
        ev('AGENT_STARTED', 'IDENTITY_CONSISTENCY', 's', { attempt: 1 }),
        ev('AGENT_ATTEMPT_FAILED', 'IDENTITY_CONSISTENCY', 'bad output', { attempt: 1 }),
        ev('AGENT_SUCCEEDED', 'IDENTITY_CONSISTENCY', 'ok', { attempt: 2 }),
        ev('AGENT_FALLBACK', 'RISK_INDICATOR'),
      ],
      'RECOMMENDING',
    );
    expect(p.agents.IDENTITY_CONSISTENCY.state).toBe('retried');
    expect(p.agents.RISK_INDICATOR.state).toBe('failed');
  });

  it('marks the outcome as waiting for a human when review is requested', () => {
    const p = deriveProgress([ev('POLICY_EVALUATED'), ev('HUMAN_REVIEW_REQUESTED')], 'AWAITING_HUMAN_REVIEW');
    expect(p.policy.state).toBe('done');
    expect(p.outcome.state).toBe('queued');
  });
});

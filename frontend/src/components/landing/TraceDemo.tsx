import { useEffect, useState } from 'react';
import { useInView, usePrefersReducedMotion } from '../../hooks/useInView';

type Tone = 'done' | 'retried' | 'failed' | 'info' | 'human';

interface DemoEvent {
  type: string;
  agent: string | null;
  message: string;
  tone: Tone;
}

/**
 * A replay of a real run's trace (sample case CASE-1006 with a simulated Identity fault), shown
 * the way the reviewer streams it: one event at a time, with the timeline's status colours.
 */
const EVENTS: DemoEvent[] = [
  { type: 'RUN_STARTED', agent: null, message: 'Review started for CASE-1006 in EXCEPTION_ONLY mode', tone: 'info' },
  { type: 'HANDOFF', agent: 'SUPERVISOR', message: 'Supervisor → Documents, Identity, Risk (wave 1, in parallel)', tone: 'info' },
  { type: 'AGENT_PROGRESS', agent: 'DOCUMENTS', message: 'Checked 3 document(s) against 3 requirement(s): 0 missing', tone: 'info' },
  { type: 'AGENT_ATTEMPT_FAILED', agent: 'IDENTITY', message: 'Attempt 1 returned output that failed its contract, retrying', tone: 'retried' },
  { type: 'AGENT_PROGRESS', agent: 'RISK', message: '2 risk factor(s) identified → score 25/100 (MEDIUM)', tone: 'info' },
  { type: 'AGENT_SUCCEEDED', agent: 'DOCUMENTS', message: 'COMPLETE · all required documents in place', tone: 'done' },
  { type: 'AGENT_SUCCEEDED', agent: 'IDENTITY', message: 'CONSISTENT on attempt 2', tone: 'retried' },
  { type: 'AGENT_SUCCEEDED', agent: 'RISK', message: 'MEDIUM risk · 2 factors', tone: 'done' },
  { type: 'HANDOFF', agent: 'SUPERVISOR', message: 'Supervisor → Recommendation (inputs from 3 specialists)', tone: 'info' },
  { type: 'AGENT_SUCCEEDED', agent: 'RECOMMENDATION', message: 'APPROVE at 77% confidence (rule R6)', tone: 'done' },
  { type: 'POLICY_EVALUATED', agent: null, message: 'G3 failed: confidence 0.77 < 0.85 → human review required', tone: 'retried' },
  { type: 'HUMAN_REVIEW_REQUESTED', agent: null, message: 'Awaiting human decision on APPROVE recommendation', tone: 'human' },
];

const STEP_MS = 650;
const PAUSE_MS = 3200;

export function TraceDemo() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? EVENTS.length : 0);

  useEffect(() => {
    if (!inView || reduced) return;
    const done = shown >= EVENTS.length;
    const timer = window.setTimeout(() => setShown(done ? 0 : shown + 1), done ? PAUSE_MS : STEP_MS);
    return () => window.clearTimeout(timer);
  }, [inView, reduced, shown]);

  const running = shown < EVENTS.length;

  return (
    <div ref={ref} className="trace-demo" aria-label="Example execution trace">
      <div className="trace-demo__bar">
        <span className="trace-demo__dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="mono">GET /api/runs/7f3a…/stream</span>
        <span className={`trace-demo__live ${running ? 'is-live' : ''}`}>{running ? 'LIVE' : 'PAUSED FOR REVIEW'}</span>
      </div>
      <ol className="trace-demo__list">
        {EVENTS.slice(0, shown).map((e, i) => (
          <li key={i} className={`trace-demo__item trace-demo__item--${e.tone}`}>
            <span className="trace-demo__dot" />
            <span className="trace-demo__seq mono">{String(i + 1).padStart(2, '0')}</span>
            <span className="trace-demo__type mono">{e.type}</span>
            {e.agent && <span className="trace-demo__agent">{e.agent.toLowerCase()}</span>}
            <span className="trace-demo__msg">{e.message}</span>
          </li>
        ))}
        {running && (
          <li className="trace-demo__item trace-demo__item--cursor" aria-hidden>
            <span className="trace-demo__dot" />
            <span className="trace-demo__typing">
              <i />
              <i />
              <i />
            </span>
          </li>
        )}
      </ol>
    </div>
  );
}

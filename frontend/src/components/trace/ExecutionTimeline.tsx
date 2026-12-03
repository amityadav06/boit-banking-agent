import type { TraceEvent } from '../../types';
import { AGENT_LABEL, formatTime, humanize } from '../../lib/format';
import type { Tone } from '../../lib/format';
import { Badge } from '../common/Badge';

function eventTone(e: TraceEvent): Tone {
  switch (e.type) {
    case 'AGENT_SUCCEEDED':
      return typeof e.payload?.attempt === 'number' && e.payload.attempt > 1 ? 'warning' : 'success';
    case 'AGENT_ATTEMPT_FAILED':
    case 'HUMAN_REVIEW_REQUESTED':
      return 'warning';
    case 'AGENT_FALLBACK':
    case 'RUN_FAILED':
      return 'danger';
    case 'ACTION_EXECUTED':
    case 'RUN_COMPLETED':
      return 'success';
    case 'HANDOFF':
    case 'POLICY_EVALUATED':
    case 'HUMAN_REVIEW_RECORDED':
    case 'AGENT_STARTED':
      return 'accent';
    default:
      return 'neutral';
  }
}

/** Vertical execution timeline. While live, new events animate in as they stream from the server. */
export function ExecutionTimeline({ trace, live }: { trace: TraceEvent[]; live: boolean }) {
  return (
    <ol className="timeline">
      {trace.map((e) => {
        if (e.type === 'AGENT_PROGRESS') {
          return (
            <li key={e.seq} className="timeline__item timeline__item--thought">
              <span className="timeline__dot" aria-hidden />
              <p className="timeline__thought">
                <span className="strong">{e.agent ? AGENT_LABEL[e.agent] : 'Agent'}:</span> {e.message}
              </p>
            </li>
          );
        }
        const tone = eventTone(e);
        return (
          <li key={e.seq} className={`timeline__item timeline__item--${tone}`}>
            <span className="timeline__dot" aria-hidden />
            <div className="timeline__body">
              <div className="timeline__meta">
                <Badge tone={tone}>{humanize(e.type)}</Badge>
                {e.agent && <span className="small strong">{AGENT_LABEL[e.agent]}</span>}
                <time className="muted small mono">{formatTime(e.createdAt)}</time>
              </div>
              <p>{e.message}</p>
              {e.type === 'POLICY_EVALUATED' && Array.isArray(e.payload?.reasons) && (
                <ul className="bullet-list small mono">
                  {(e.payload.reasons as unknown[]).map((r) => (
                    <li key={String(r)} className={String(r).startsWith('PASS') ? 'text-success' : 'text-danger'}>
                      {String(r)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        );
      })}
      {live && (
        <li className="timeline__item timeline__item--pending">
          <span className="timeline__dot" aria-hidden />
          <p className="timeline__thought muted">Waiting for the next agent event…</p>
        </li>
      )}
    </ol>
  );
}

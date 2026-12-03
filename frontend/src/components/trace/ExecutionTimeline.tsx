import type { AgentName, RunDetail, TraceEvent } from '../../types';
import { agentStatusView } from '../../lib/agentStatus';
import { AGENT_LABEL, formatTime, humanize } from '../../lib/format';
import type { Tone } from '../../lib/format';
import { Badge } from '../common/Badge';

const AGENT_ORDER: AgentName[] = ['DOCUMENT_COMPLETENESS', 'IDENTITY_CONSISTENCY', 'RISK_INDICATOR', 'RECOMMENDATION'];

function eventTone(e: TraceEvent): Tone {
  switch (e.type) {
    case 'AGENT_SUCCEEDED':
      return typeof e.payload?.attempt === 'number' && e.payload.attempt > 1 ? 'warning' : 'success';
    case 'AGENT_ATTEMPT_FAILED':
      return 'warning';
    case 'AGENT_FALLBACK':
    case 'RUN_FAILED':
      return 'danger';
    case 'ACTION_EXECUTED':
    case 'RUN_COMPLETED':
      return 'success';
    case 'HUMAN_REVIEW_REQUESTED':
      return 'warning';
    case 'HANDOFF':
    case 'POLICY_EVALUATED':
    case 'HUMAN_REVIEW_RECORDED':
      return 'accent';
    default:
      return 'neutral';
  }
}

/** Vertical execution timeline: per-agent summary + every orchestration event in order. */
export function ExecutionTimeline({ detail }: { detail: RunDetail }) {
  return (
    <div className="timeline-layout">
      <div className="agent-summary">
        {AGENT_ORDER.map((name) => {
          const r = detail.agentResults[name];
          const view = r ? agentStatusView(r) : { tone: 'neutral' as const, label: 'Not run' };
          return (
            <div key={name} className={`agent-summary__item agent-summary__item--${view.tone}`}>
              <span className="small">{AGENT_LABEL[name]}</span>
              <Badge tone={view.tone}>{view.label}</Badge>
              {r && <span className="muted small">{r.durationMs} ms</span>}
            </div>
          );
        })}
      </div>

      <ol className="timeline">
        {detail.trace.map((e) => {
          const tone = eventTone(e);
          return (
            <li key={e.id} className={`timeline__item timeline__item--${tone}`}>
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
      </ol>
    </div>
  );
}

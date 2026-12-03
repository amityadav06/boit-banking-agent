import type { AutonomyMode, RunDetail } from '../../types';
import { AUTONOMY_LABEL, DECISION_LABEL, RUN_STATUS_LABEL, decisionTone, formatDateTime, humanize, percent } from '../../lib/format';
import { Badge } from '../common/Badge';
import { RichText } from '../common/RichText';

/** Always-visible summary: autonomy mode, AI recommendation, and the executed outcome (kept visually separate). */
export function OutcomeBanner({
  detail,
  mode,
  live,
  latestMessage,
}: {
  detail: RunDetail | null;
  mode: AutonomyMode;
  live: boolean;
  latestMessage: string | null;
}) {
  const run = detail?.run;
  const rec = run?.recommendation;
  const action = detail?.actions[0];
  const shownMode = run?.autonomyMode ?? mode;

  return (
    <div className="outcome">
      <div className="outcome__cell">
        <span className="label">Autonomy mode</span>
        <strong>{AUTONOMY_LABEL[shownMode]}</strong>
        {run && <span className="muted small">Run status: {RUN_STATUS_LABEL[run.status]}</span>}
      </div>

      <div className="outcome__cell outcome__cell--wide">
        <span className="label">AI recommendation</span>
        {rec ? (
          <>
            <div className="outcome__decision">
              <Badge tone={decisionTone(rec.decision)}>{DECISION_LABEL[rec.decision]}</Badge>
              <span className="muted">confidence {percent(rec.confidence)}</span>
              {rec.hardStop && <Badge tone="danger">Hard stop</Badge>}
            </div>
            <RichText text={rec.explanation} className="outcome__explanation" />
          </>
        ) : live ? (
          <div className="outcome__working">
            <span className="spinner__dot" aria-hidden />
            <div>
              <strong>Agents are reviewing this case…</strong>
              {latestMessage && <p className="muted small">{latestMessage}</p>}
            </div>
          </div>
        ) : (
          <span className="muted">{run?.status === 'FAILED' ? `Run failed: ${run.error ?? 'unknown error'}` : 'Not reviewed yet — run the agents.'}</span>
        )}
      </div>

      <div className="outcome__cell">
        <span className="label">Executed outcome</span>
        {action ? (
          <>
            <Badge tone={action.actionType === 'APPROVE_ONBOARDING' ? 'success' : 'danger'}>{humanize(action.actionType)}</Badge>
            <span className="muted small">
              by {action.authorizationType === 'HUMAN' ? `reviewer ${action.authorizedBy}` : `policy ${action.authorizedBy}`}
              <br />
              {formatDateTime(action.executedAt)}
            </span>
          </>
        ) : live ? (
          <Badge tone="accent">Pending — decided after review</Badge>
        ) : run?.status === 'AWAITING_HUMAN_REVIEW' ? (
          <Badge tone="warning">Awaiting human decision</Badge>
        ) : (
          <span className="muted">No action executed</span>
        )}
      </div>
    </div>
  );
}

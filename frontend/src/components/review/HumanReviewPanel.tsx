import { useState } from 'react';
import type { HumanDecision, RunDetail } from '../../types';
import { DECISION_LABEL } from '../../lib/format';

interface Props {
  detail: RunDetail;
  busy: boolean;
  onSubmit: (review: { reviewer: string; decision: HumanDecision; comment: string }) => void;
}

const OVERRIDE_MIN = 10;

/**
 * Reviewer decision form for runs awaiting a human. A justification is required when the
 * reviewer overrides the AI or decides a referred case (the server enforces the same rule).
 */
export function HumanReviewPanel({ detail, busy, onSubmit }: Props) {
  const rec = detail.run.recommendation;
  const policyReasons = detail.run.policy?.reasons ?? [];
  const [reviewer, setReviewer] = useState('');
  const [decision, setDecision] = useState<HumanDecision>(rec?.decision === 'REJECT' ? 'REJECT' : 'APPROVE');
  const [comment, setComment] = useState('');

  const referred = rec === null || rec.decision === 'REFER';
  const isOverride = !referred && rec.decision !== decision;
  // Mirrors the backend rule: justify any decision the human forms themselves.
  const commentRequired = referred || isOverride;
  const requirementText = referred ? 'required — explain your decision on this referred case' : 'required — you are overriding the AI';
  const invalid = reviewer.trim().length < 2 || (commentRequired && comment.trim().length < OVERRIDE_MIN);

  return (
    <div className="review-panel">
      <div className="review-panel__intro">
        <h3>Human decision required</h3>
        <p className="muted">
          The agents recommend <strong>{rec ? DECISION_LABEL[rec.decision] : 'manual review'}</strong>. Nothing has been executed.
          Your decision is recorded with your name and executed by the action executor.
        </p>
        {rec && rec.exceptions.length > 0 && (
          <ul className="bullet-list">
            {rec.exceptions.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        {policyReasons.some((r) => r.startsWith('FAIL')) && (
          <details>
            <summary className="small">Why automation was not permitted</summary>
            <ul className="bullet-list small">
              {policyReasons.filter((r) => r.startsWith('FAIL')).map((r) => (
                <li key={r}>{r.replace(/^FAIL /, '')}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <form
        className="review-panel__form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) onSubmit({ reviewer: reviewer.trim(), decision, comment: comment.trim() });
        }}
      >
        <label className="field">
          <span className="label">Reviewer name</span>
          <input value={reviewer} onChange={(e) => setReviewer(e.target.value)} placeholder="e.g. Reviewer A" maxLength={64} />
        </label>
        <fieldset className="segmented segmented--compact" aria-label="Decision">
          {(['APPROVE', 'REJECT'] as const).map((d) => (
            <label key={d} className={`segmented__option ${decision === d ? 'is-active' : ''}`}>
              <input type="radio" name="decision" value={d} checked={decision === d} onChange={() => setDecision(d)} />
              {d === 'APPROVE' ? 'Approve' : 'Reject'}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span className="label">
            Comment{' '}
            {commentRequired ? (
              <span className="text-warning">
                ({requirementText}, min {OVERRIDE_MIN} chars)
              </span>
            ) : (
              '(optional)'
            )}
          </span>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={2000} />
        </label>
        <button className="btn btn--primary" type="submit" disabled={busy || invalid}>
          {busy ? 'Submitting…' : `Submit decision: ${decision === 'APPROVE' ? 'Approve' : 'Reject'}`}
        </button>
      </form>
    </div>
  );
}

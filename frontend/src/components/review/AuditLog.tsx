import type { RunDetail } from '../../types';
import { AGENT_LABEL, formatTime } from '../../lib/format';
import { Badge } from '../common/Badge';

/** Append-only per-attempt audit rows, plus executed actions and human reviews. */
export function AuditLog({ detail }: { detail: RunDetail }) {
  return (
    <div className="stack">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Agent</th>
              <th>Attempt</th>
              <th>Status</th>
              <th>Input hash</th>
              <th>Duration</th>
              <th>Output / error</th>
            </tr>
          </thead>
          <tbody>
            {detail.audit.map((a) => (
              <tr key={a.id}>
                <td className="mono small">{formatTime(a.startedAt)}</td>
                <td>{AGENT_LABEL[a.agent]}</td>
                <td>{a.attempt}</td>
                <td>
                  <Badge tone={a.status === 'SUCCEEDED' ? 'success' : a.status === 'FALLBACK' ? 'danger' : 'warning'}>{a.status}</Badge>
                </td>
                <td className="mono small" title={a.inputHash}>
                  {a.inputHash.slice(0, 12)}…
                </td>
                <td className="small">{a.durationMs} ms</td>
                <td className="small">
                  {a.error && <div className="text-danger">{a.error}</div>}
                  {a.output !== null && (
                    <details>
                      <summary>View output</summary>
                      <pre className="json">{JSON.stringify(a.output, null, 2)}</pre>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail.reviews.length > 0 && (
        <div>
          <h4>Human reviews</h4>
          <ul className="bullet-list">
            {detail.reviews.map((r) => (
              <li key={r.id}>
                <strong>{r.reviewer}</strong> decided <strong>{r.decision}</strong>
                {r.agreesWithRecommendation ? ' (agreed with AI)' : ' (overrode AI)'} — {r.comment || 'no comment'}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

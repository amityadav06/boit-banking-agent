import type { CaseSummary } from '../../types';
import { CASE_STATUS_LABEL, DECISION_LABEL, caseStatusTone, decisionTone } from '../../lib/format';
import { Badge } from '../common/Badge';
import { Spinner } from '../common/Feedback';

interface Props {
  cases: CaseSummary[] | null;
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewCase: () => void;
  onReset: () => void;
}

/** Left-hand list of cases with status and latest AI recommendation, plus New case and Reset demo data. */
export function CaseList({ cases, loading, selectedId, onSelect, onNewCase, onReset }: Props) {
  return (
    <aside className="sidebar" aria-label="Cases">
      <div className="sidebar__header">
        <h2>Cases {cases && <span className="muted">({cases.length})</span>}</h2>
        <button className="btn btn--primary btn--sm" onClick={onNewCase}>
          + New case
        </button>
      </div>

      {loading && !cases && <Spinner />}

      <ul className="case-list">
        {cases?.map((c) => (
          <li key={c.id}>
            <button
              className={`case-item ${c.id === selectedId ? 'is-selected' : ''}`}
              onClick={() => onSelect(c.id)}
              aria-current={c.id === selectedId}
            >
              <div className="case-item__top">
                <span className="case-item__ref">{c.reference}</span>
                <Badge tone={caseStatusTone(c.status)}>{CASE_STATUS_LABEL[c.status]}</Badge>
              </div>
              <div className="case-item__name">{c.customerName}</div>
              <div className="case-item__bottom">
                <span className="muted">{c.customerType.replace('_', ' ').toLowerCase()}</span>
                {c.latestRecommendation && (
                  <span className={`dot-label dot-label--${decisionTone(c.latestRecommendation)}`}>
                    AI: {DECISION_LABEL[c.latestRecommendation]}
                  </span>
                )}
              </div>
            </button>
          </li>
        ))}
      </ul>

      <div className="sidebar__footer">
        <button className="btn btn--link" onClick={onReset} title="Restore the synthetic sample cases (development only)">
          Reset demo data
        </button>
      </div>
    </aside>
  );
}

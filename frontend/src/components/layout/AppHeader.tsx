import type { AgentsMeta } from '../../types';
import { Link } from '../common/Link';

/** Top bar: product name, the synthetic-data notice, LLM provider and autonomy policy version. */
export function AppHeader({ meta }: { meta: AgentsMeta | null }) {
  return (
    <header className="app-header">
      <Link to="/" className="app-header__brand" title="Back to the overview">
        <span className="app-header__logo" aria-hidden>✓</span>
        <div>
          <h1>Onboarding Case Reviewer</h1>
          <p>Multi-agent review of synthetic onboarding cases</p>
        </div>
      </Link>
      <div className="app-header__meta">
        <span className="pill pill--warning" title="This application only processes synthetic test data">
          Synthetic data only
        </span>
        {meta && (
          <>
            <span className="pill" title="Explanation writer. Decisions are always rule-based.">LLM: {meta.llmProvider}</span>
            <span className="pill">{meta.policyVersion}</span>
          </>
        )}
      </div>
    </header>
  );
}

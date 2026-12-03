import { api } from '../../api/client';
import { useAsync } from '../../hooks/useAsync';
import { CUSTOMER_TYPES, PRODUCTS } from '../../lib/caseOptions';
import type { OnboardingCaseInput } from '../../types';
import { ErrorNotice, Spinner } from '../common/Feedback';

const labelOf = <V extends string>(options: readonly { value: V; label: string }[], v: V) => options.find((o) => o.value === v)?.label ?? v;

/** The bundled synthetic scenarios. Picking one copies it into the form under a new reference. */
export function SamplePicker({ onPick }: { onPick: (sample: OnboardingCaseInput) => void }) {
  const samples = useAsync(() => api.listSamples(), []);
  if (samples.error) return <ErrorNotice error={samples.error} />;
  if (!samples.data) return <Spinner label="Loading samples…" />;
  return (
    <div className="sample-grid">
      {samples.data.map((s) => (
        <article key={s.reference} className="sample-card">
          <div className="sample-card__head">
            <strong>{s.customer.fullName}</strong>
            <span className="mono small muted">{s.reference}</span>
          </div>
          <p className="small muted">
            {labelOf(CUSTOMER_TYPES, s.customer.customerType)} · {labelOf(PRODUCTS, s.customer.productRequested)} · {s.documents.length} document
            {s.documents.length === 1 ? '' : 's'}
          </p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => onPick(s)}>
            Use as starting point
          </button>
        </article>
      ))}
    </div>
  );
}

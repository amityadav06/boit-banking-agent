import { useInView } from '../../hooks/useInView';

/**
 * "How a review runs": the workflow as an animated pipeline. Stages light up in order on a
 * loop once the section is visible (the three specialists together, as they really run).
 */
const STAGES = [
  { key: 'case', title: 'Case intake', detail: 'Validated against the case contract. Synthetic data only.' },
  { key: 'supervisor', title: 'Supervisor', detail: 'Plans the graph and hands each agent only the fields it needs.' },
  { key: 'specialists', title: 'Three specialists', detail: 'Documents, Identity and Risk run in parallel.' },
  { key: 'recommendation', title: 'Recommendation', detail: 'Combines the typed results into one decision.' },
  { key: 'policy', title: 'Autonomy policy', detail: 'Six guardrails decide if it may run without a person.' },
  { key: 'action', title: 'Action executor', detail: 'The only component allowed to change a case.' },
];

const SPECIALISTS = ['Documents', 'Identity', 'Risk'];

const DETAILS = [
  { title: 'Controlled hand-offs', text: 'Each agent receives a typed input built by the Supervisor, never the whole case. A missing upstream result stops the run instead of guessing.' },
  { title: 'Parallel waves', text: 'Agents whose inputs are ready run together. The Recommendation agent waits for all three specialists, then the run moves on.' },
  { title: 'Retries with a safety net', text: 'Every attempt has a timeout and output validation, with exponential back-off. When attempts run out, a conservative fallback is used and flagged.' },
  { title: 'Explicit termination', text: 'A state machine defines how a run ends: completed, awaiting a human, superseded, or failed with no action executed.' },
];

export function WorkflowSection() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  return (
    <>
      <div ref={ref} className={`flow ${inView ? 'is-in' : ''}`}>
        {STAGES.map((s, i) => (
          <div key={s.key} className={`flow__stage flow__stage--${s.key}`} style={{ ['--n' as string]: i }}>
            {s.key === 'specialists' ? (
              <div className="flow__trio">
                {SPECIALISTS.map((name) => (
                  <span key={name} className="flow__node flow__node--mini">
                    <i className="flow__pulse" />
                    {name}
                  </span>
                ))}
              </div>
            ) : (
              <span className="flow__node">
                <i className="flow__pulse" />
                {s.title}
              </span>
            )}
            <p>
              {s.key === 'specialists' && <strong>{s.title}. </strong>}
              {s.detail}
            </p>
            {i < STAGES.length - 1 && <span className="flow__link" aria-hidden />}
          </div>
        ))}
      </div>
      <div className="flow-details">
        {DETAILS.map((d) => (
          <div key={d.title} className="flow-detail">
            <h4>{d.title}</h4>
            <p>{d.text}</p>
          </div>
        ))}
      </div>
    </>
  );
}

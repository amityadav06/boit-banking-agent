import { useInView } from '../../hooks/useInView';

/** "Rules decide, the LLM explains": the deterministic decision and the prose written about it. */
export function ExplainSection() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  return (
    <div ref={ref} className={`explain ${inView ? 'is-in' : ''}`}>
      <div className="explain__card explain__card--rules">
        <span className="explain__tag">Rules decide</span>
        <pre className="explain__code mono">
          <span className="c">{'// recommendation/rules.ts (pure, unit-tested)'}</span>
          {'\n'}R1 risk PROHIBITED       → <b className="r">REJECT</b> hard stop
          {'\n'}R2 any agent degraded    → <b className="a">REFER</b>
          {'\n'}R3 documents incomplete  → <b className="a">REFER</b>
          {'\n'}R5 risk HIGH             → <b className="a">REFER</b>
          {'\n'}R6 risk MEDIUM           → <b className="g">APPROVE</b> 0.77
        </pre>
        <span className="explain__out">
          outcome: <b>APPROVE</b> · basis: [R6]
        </span>
      </div>

      <div className="explain__bridge" aria-hidden>
        <span>outcome + non-personal facts</span>
        <i />
      </div>

      <div className="explain__card explain__card--llm">
        <span className="explain__tag explain__tag--llm">LLM explains</span>
        <p>
          <strong>The application can be approved, with a closer look at risk.</strong> All three required documents are verified and in date,
          and the declared identity matches the national ID card.
        </p>
        <ul>
          <li>
            <strong>Cash-intensive</strong> business activity
          </li>
          <li>
            <strong>Medium-risk</strong> country exposure
          </li>
        </ul>
        <p className="explain__next">
          <strong>Next step:</strong> open the account with standard monitoring.
        </p>
        <span className="explain__out">Template fallback if the LLM is unavailable</span>
      </div>
    </div>
  );
}

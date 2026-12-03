import type { CSSProperties } from 'react';
import { useInView } from '../../hooks/useInView';

/**
 * Small illustrative read-outs for each agent card. They animate in once visible; the values
 * mirror what the real agents produce for the synthetic sample cases.
 */

const step = (i: number) => ({ '--step': i }) as CSSProperties;

export function DocumentVisual() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.4 });
  const rows = [
    { doc: 'National ID card', note: 'photo ID · verified · in date', ok: true },
    { doc: 'Proof of address', note: 'verified · under 90 days old', ok: true },
    { doc: 'Bank statement', note: 'evidence of business income', ok: true },
    { doc: 'Source of funds', note: 'not required under £10k', ok: null },
  ];
  return (
    <div ref={ref} className={`av av-docs ${inView ? 'is-in' : ''}`}>
      <div className="av__title">Requirement checklist</div>
      <ul>
        {rows.map((r, i) => (
          <li key={r.doc} style={step(i)}>
            <span className={`av__mark ${r.ok === null ? 'av__mark--na' : ''}`}>{r.ok === null ? '–' : '✓'}</span>
            <span>
              <strong>{r.doc}</strong>
              <small>{r.note}</small>
            </span>
          </li>
        ))}
      </ul>
      <div className="av__bar">
        <span style={{ '--to': '100%' } as CSSProperties} />
      </div>
      <div className="av__foot">
        <span className="av-pill av-pill--success">COMPLETE</span>
        <span className="muted">3 of 3 requirements met</span>
      </div>
    </div>
  );
}

export function IdentityVisual() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.4 });
  const rows = [
    { field: 'Name', declared: 'Jordan Mockley', doc: 'Jordon Mockley', tone: 'warning', note: 'minor · 1 letter' },
    { field: 'Date of birth', declared: '1991-07-02', doc: '1991-07-02', tone: 'success', note: 'match' },
    { field: 'ID number', declared: 'SYN-P-100102', doc: 'SYN-P-100102', tone: 'success', note: 'match' },
    { field: 'Postcode', declared: 'ZZ2 2BB', doc: 'ZZ2 2BB', tone: 'success', note: 'match' },
  ];
  return (
    <div ref={ref} className={`av av-id ${inView ? 'is-in' : ''}`}>
      <div className="av-id__cols">
        <span>Application</span>
        <span />
        <span>Passport</span>
      </div>
      {rows.map((r, i) => (
        <div key={r.field} className="av-id__row" style={step(i)}>
          <span className="av-id__cell">
            <small>{r.field}</small>
            {r.declared}
          </span>
          <span className={`av-id__link av-id__link--${r.tone}`}>
            <i />
            <em>{r.note}</em>
          </span>
          <span className="av-id__cell">
            <small>{r.field}</small>
            {r.doc}
          </span>
        </div>
      ))}
      <div className="av__foot">
        <span className="av-pill av-pill--warning">MINOR_DISCREPANCIES</span>
        <span className="muted">typo, not a mismatch</span>
      </div>
    </div>
  );
}

export function RiskVisual() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.4 });
  const score = 25;
  const factors = [
    { name: 'Cash-intensive activity', weight: 15 },
    { name: 'Medium-risk country exposure', weight: 10 },
    { name: 'Sanctions, PEP, adverse media: clear', weight: 0 },
  ];
  // Semicircle gauge: 0 → 180 degrees.
  const angle = (score / 100) * 180;
  return (
    <div ref={ref} className={`av av-risk ${inView ? 'is-in' : ''}`}>
      <svg viewBox="0 0 200 116" className="av-gauge">
        <path d="M20 100 A80 80 0 0 1 180 100" className="av-gauge__track" />
        <path d="M20 100 A80 80 0 0 1 180 100" className="av-gauge__fill" pathLength={100} style={{ '--score': score } as CSSProperties} />
        <line x1="100" y1="100" x2="100" y2="34" className="av-gauge__needle" style={{ '--angle': `${angle - 90}deg` } as CSSProperties} />
        <circle cx="100" cy="100" r="5" className="av-gauge__hub" />
        <text x="22" y="114" className="av-gauge__lbl">0</text>
        <text x="58" y="44" className="av-gauge__lbl">25</text>
        <text x="96" y="14" className="av-gauge__lbl">50</text>
        <text x="168" y="114" className="av-gauge__lbl">100</text>
      </svg>
      <div className="av-risk__score">
        <strong>{score}</strong>/100 <span className="av-pill av-pill--warning">MEDIUM</span>
      </div>
      <ul className="av-risk__factors">
        {factors.map((f, i) => (
          <li key={f.name} style={step(i)}>
            <span>{f.name}</span>
            <span className="av-risk__w">
              <i style={{ '--w': `${f.weight * 3}%` } as CSSProperties} />+{f.weight}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DecisionVisual() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.4 });
  const basis = [
    { rule: 'R3', text: 'Documents complete · no referral', ok: true },
    { rule: 'R4', text: 'Identity consistent · no referral', ok: true },
    { rule: 'R6', text: 'Medium risk → approve, lower confidence', ok: true },
  ];
  return (
    <div ref={ref} className={`av av-decision ${inView ? 'is-in' : ''}`}>
      <div className="av-decision__outcomes">
        <span className="av-outcome av-outcome--on">APPROVE</span>
        <span className="av-outcome">REFER</span>
        <span className="av-outcome">REJECT</span>
      </div>
      <ul>
        {basis.map((b, i) => (
          <li key={b.rule} style={step(i)}>
            <span className="mono av-rule">{b.rule}</span>
            {b.text}
          </li>
        ))}
      </ul>
      <div className="av__conf">
        <span>Confidence</span>
        <div className="av__bar">
          <span style={{ '--to': '77%' } as CSSProperties} />
        </div>
        <strong>77%</strong>
      </div>
      <p className="av-decision__note">0.97 − 0.008 × risk score · below 0.85, so a person decides</p>
    </div>
  );
}

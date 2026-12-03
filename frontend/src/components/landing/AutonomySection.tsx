import { useState } from 'react';
import { useInView } from '../../hooks/useInView';

type Mode = 'HUMAN_APPROVAL_REQUIRED' | 'EXCEPTION_ONLY';

const MODES: { mode: Mode; label: string; summary: string }[] = [
  { mode: 'HUMAN_APPROVAL_REQUIRED', label: 'Human approval required', summary: 'Agents recommend; a named reviewer decides every case.' },
  { mode: 'EXCEPTION_ONLY', label: 'Human review on exception', summary: 'Clean, confident outcomes execute automatically; everything else goes to a person.' },
];

/** The six guardrails from `backend/src/autonomy/policy.ts`. */
const GUARDRAILS = [
  { id: 'G1', text: 'The decision is Approve or Reject, never Refer' },
  { id: 'G2', text: 'No agent fell back to a degraded result' },
  { id: 'G3', text: 'Confidence is at least 0.85' },
  { id: 'G4', text: 'The Recommendation agent raised no exceptions' },
  { id: 'G5', text: 'Automatic rejection only on a hard stop' },
  { id: 'G6', text: 'No automatic approval at HIGH or PROHIBITED risk' },
];

/**
 * Interactive comparison of the two autonomy modes. Switching mode re-routes the animated
 * path: straight to the executor when the guardrails pass, or through a human reviewer.
 */
export function AutonomySection() {
  const [mode, setMode] = useState<Mode>('EXCEPTION_ONLY');
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const auto = mode === 'EXCEPTION_ONLY';

  return (
    <div ref={ref} className={`autonomy ${inView ? 'is-in' : ''}`}>
      <div className="autonomy__panel">
        <div className="autonomy__toggle" role="radiogroup" aria-label="Autonomy mode">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={mode === m.mode}
              className={mode === m.mode ? 'is-active' : ''}
              onClick={() => setMode(m.mode)}
            >
              {m.label}
            </button>
          ))}
          <span className={`autonomy__thumb ${auto ? 'is-right' : ''}`} aria-hidden />
        </div>
        <p className="autonomy__summary">{MODES.find((m) => m.mode === mode)?.summary}</p>

        <div className={`route ${auto ? 'route--auto' : 'route--human'}`} key={mode}>
          <span className="route__node">Recommendation</span>
          <span className="route__edge" />
          <span className="route__node route__node--policy">{auto ? 'Guardrails G1–G6' : 'Policy: always a human'}</span>
          <span className="route__edge" />
          <div className="route__split">
            <span className="route__node route__node--auto">
              <b>Auto-execute</b>
              <small>authorised by autonomy-policy/1.0.0</small>
            </span>
            <span className="route__node route__node--human">
              <b>Human review</b>
              <small>reviewer named · justification when overriding</small>
            </span>
          </div>
          <span className="route__edge" />
          <span className="route__node route__node--exec">Action executor</span>
        </div>
      </div>

      <ul className="guardrails">
        {GUARDRAILS.map((g, i) => (
          <li key={g.id} style={{ ['--n' as string]: i }} className={auto ? '' : 'is-muted'}>
            <span className="guardrails__id mono">{g.id}</span>
            <span>{g.text}</span>
            <span className="guardrails__check" aria-hidden>
              ✓
            </span>
          </li>
        ))}
        <li className="guardrails__note">
          {auto ? 'All six must pass. One failure sends the case to a person.' : 'Guardrails are still evaluated and recorded, but nothing executes without a reviewer.'}
        </li>
      </ul>
    </div>
  );
}

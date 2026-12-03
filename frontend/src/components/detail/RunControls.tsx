import { useId, useState } from 'react';
import type { AutonomyMode, FaultPlan } from '../../types';
import { AUTONOMY_LABEL } from '../../lib/format';
import { Select } from '../common/Select';
import { FAULT_PRESETS } from './faultPresets';

const FAULT_OPTIONS = FAULT_PRESETS.map((p) => ({ value: p.id, label: p.label }));

interface Props {
  mode: AutonomyMode;
  onModeChange: (m: AutonomyMode) => void;
  disabledReason: string | null;
  busy: boolean;
  onRun: (faults: FaultPlan[]) => void;
}

/** The two autonomy modes, with the hint shown on hover. */
const MODES: { mode: AutonomyMode; hint: string }[] = [
  { mode: 'HUMAN_APPROVAL_REQUIRED', hint: 'Every recommendation waits for a human decision.' },
  { mode: 'EXCEPTION_ONLY', hint: 'Clean, high-confidence outcomes execute automatically; exceptions go to a human.' },
];

/** Choose the autonomy mode and an optional failure simulation, then start an agent review. */
export function RunControls({ mode, onModeChange, disabledReason, busy, onRun }: Props) {
  const faultId = useId();
  const [presetId, setPresetId] = useState('none');
  const preset = FAULT_PRESETS.find((p) => p.id === presetId) ?? FAULT_PRESETS[0];

  return (
    <div className="run-controls">
      <fieldset className="segmented" aria-label="Autonomy mode">
        <legend className="label">Autonomy mode</legend>
        {MODES.map((m) => (
          <label key={m.mode} className={`segmented__option ${mode === m.mode ? 'is-active' : ''}`} title={m.hint}>
            <input type="radio" name="autonomy" value={m.mode} checked={mode === m.mode} onChange={() => onModeChange(m.mode)} />
            {AUTONOMY_LABEL[m.mode]}
          </label>
        ))}
      </fieldset>

      <div className="field run-controls__fault">
        <label className="label" htmlFor={faultId}>
          Failure simulation
        </label>
        <Select id={faultId} value={presetId} options={FAULT_OPTIONS} onChange={setPresetId} />
      </div>

      <div className="run-controls__action">
        <button
          className="btn btn--primary"
          disabled={busy || disabledReason !== null}
          title={disabledReason ?? undefined}
          onClick={() => onRun(preset?.faults ?? [])}
        >
          {busy ? 'Agents working…' : 'Run agent review'}
        </button>
        {disabledReason && <span className="muted small">{disabledReason}</span>}
      </div>
    </div>
  );
}

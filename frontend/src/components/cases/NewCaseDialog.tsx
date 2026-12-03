import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { api } from '../../api/client';
import type { OnboardingCase } from '../../types';
import { ErrorNotice } from '../common/Feedback';
import { CASE_TEMPLATE } from './caseTemplate';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (c: OnboardingCase) => void;
}

/** Create a case by editing a JSON template or uploading a synthetic case file. Validation is server-side (zod). */
export function NewCaseDialog({ open, onClose, onCreated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(() => JSON.stringify(CASE_TEMPLATE, null, 2));
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setText(await file.text());
    setError(null);
    e.target.value = '';
  };

  const submit = async () => {
    setError(null);
    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      setError(new Error('The case is not valid JSON.'));
      return;
    }
    setSaving(true);
    try {
      onCreated(await api.createCase(payload));
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={dialogRef} className="dialog" onClose={onClose} aria-labelledby="new-case-title">
      <header className="dialog__header">
        <h2 id="new-case-title">New onboarding case</h2>
        <button className="btn btn--ghost btn--sm" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <p className="muted">
        Edit the synthetic template or upload a JSON file (see <code>sample-data/</code>). Only synthetic data is accepted —
        the case must include <code>"synthetic": true</code>.
      </p>
      <div className="dialog__toolbar">
        <label className="btn btn--secondary btn--sm">
          Upload JSON…
          <input type="file" accept="application/json,.json" onChange={onFile} hidden />
        </label>
        <button className="btn btn--ghost btn--sm" onClick={() => setText(JSON.stringify(CASE_TEMPLATE, null, 2))}>
          Reset template
        </button>
      </div>
      <textarea
        className="code-editor"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        aria-label="Case JSON"
      />
      {error && <ErrorNotice error={error} />}
      <footer className="dialog__footer">
        <button className="btn btn--secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn--primary" onClick={submit} disabled={saving}>
          {saving ? 'Creating…' : 'Create case'}
        </button>
      </footer>
    </dialog>
  );
}

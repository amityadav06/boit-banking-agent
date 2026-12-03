import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../../api/client';
import { useCaseForm } from '../../hooks/useCaseForm';
import { stripEmpty } from '../../lib/paths';
import { copyAsNewCase, generateSyntheticCase } from '../../lib/syntheticCase';
import type { OnboardingCase, OnboardingCaseInput } from '../../types';
import { ErrorNotice } from '../common/Feedback';
import { Tabs } from '../common/Tabs';
import { CaseForm } from './form/CaseForm';
import { JsonImport } from './JsonImport';
import { SamplePicker } from './SamplePicker';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (c: OnboardingCase) => void;
}

type Source = 'form' | 'sample' | 'upload';

const TABS: { key: Source; label: string }[] = [
  { key: 'form', label: 'Fill in form' },
  { key: 'sample', label: 'Start from a sample' },
  { key: 'upload', label: 'Upload JSON' },
];

/**
 * Create a synthetic case three ways: a guided form, a copy of a bundled sample, or an uploaded
 * JSON file. Samples and uploads land in the form so they can be reviewed before creating.
 * Validation is server-side (zod); its errors are shown against the matching form fields.
 */
export function NewCaseDialog({ open, onClose, onCreated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const form = useCaseForm(() => generateSyntheticCase());
  const [tab, setTab] = useState<Source>('form');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const loadIntoForm = (draft: OnboardingCaseInput, message: string) => {
    form.replace(draft);
    setError(null);
    setNotice(message);
    setTab('form');
    bodyRef.current?.scrollTo({ top: 0 });
  };

  const submit = async () => {
    setError(null);
    form.clearErrors();
    setSaving(true);
    try {
      const created = await api.createCase(stripEmpty(form.draft));
      setNotice(null);
      form.replace(generateSyntheticCase());
      onCreated(created);
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      if (err instanceof ApiError) form.setServerErrors(err.details);
      setError(err);
      setTab('form');
      bodyRef.current?.scrollTo({ top: 0 });
    } finally {
      setSaving(false);
    }
  };

  const errorCount = Object.keys(form.errors).length;

  return (
    <dialog ref={dialogRef} className="dialog dialog--wide" onClose={onClose} aria-labelledby="new-case-title">
      <header className="dialog__header">
        <div>
          <h2 id="new-case-title">New onboarding case</h2>
          <p className="small muted">Synthetic data only — invented names, <code>SYN-</code> IDs, <code>ZZ</code> postcodes and <code>example.test</code> e-mails.</p>
        </div>
        <button className="btn btn--ghost btn--sm" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </header>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      <div className="dialog__body" ref={bodyRef}>
        {tab === 'form' && (
          <>
            {notice && <div className="notice notice--info" role="status">{notice}</div>}
            {error && (
              errorCount > 0
                ? <div className="notice notice--danger" role="alert"><strong>{errorCount === 1 ? '1 field needs' : `${errorCount} fields need`} attention.</strong> They are highlighted below.</div>
                : <ErrorNotice error={error} />
            )}
            <div className="dialog__toolbar">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => loadIntoForm(generateSyntheticCase(), 'Generated a new synthetic applicant.')}
              >
                ↻ Regenerate synthetic applicant
              </button>
            </div>
            <CaseForm form={form} />
          </>
        )}
        {tab === 'sample' && (
          <SamplePicker onPick={(s) => loadIntoForm(copyAsNewCase(s), `Copied ${s.reference} as a new case. Change anything you like, then create it.`)} />
        )}
        {tab === 'upload' && <JsonImport onLoad={(d, source) => loadIntoForm(d, `Loaded ${source}. Review the details, then create the case.`)} />}
      </div>

      <footer className="dialog__footer">
        <span className="small muted dialog__footer-info">
          Creating <span className="mono">{form.draft.reference || '—'}</span> · {form.draft.customer.fullName || 'unnamed applicant'}
        </span>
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

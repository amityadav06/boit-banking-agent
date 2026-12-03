/**
 * Form field components bound to a `CaseForm` by dot path (e.g. `documents.0.type`).
 * Each shows its label, hint or server validation error, and links the message to the control
 * with aria-describedby.
 */

import type { ReactNode } from 'react';
import { useId } from 'react';
import type { CaseForm } from '../../../hooks/useCaseForm';
import type { Option } from '../../../lib/caseOptions';
import { DatePicker } from '../DatePicker';
import { Select } from '../Select';

interface BaseProps {
  form: CaseForm;
  path: string;
  label: string;
  hint?: string;
  required?: boolean;
  className?: string;
}

/** Label + control + hint/error, with the error wired to the control for screen readers. */
function FieldShell({ id, label, hint, error, required, className = '', children }: {
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`ff ${error ? 'ff--error' : ''} ${className}`}>
      <label htmlFor={id} className="ff__label">
        {label}
        {required && <span className="ff__req" aria-hidden> *</span>}
      </label>
      {children}
      {error ? (
        <span id={`${id}-msg`} className="ff__error" role="alert">
          {error}
        </span>
      ) : (
        hint && <span id={`${id}-msg`} className="ff__hint">{hint}</span>
      )}
    </div>
  );
}

const describedBy = (id: string, show: boolean) => (show ? { 'aria-describedby': `${id}-msg` } : {});

/** Single-line text input. */
export function TextField({ form, path, label, hint, required, className, placeholder, type = 'text' }: BaseProps & { placeholder?: string; type?: 'text' | 'email' | 'tel' }) {
  const id = useId();
  const error = form.errors[path];
  const value = form.get(path);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <input
        id={id}
        type={type}
        value={typeof value === 'string' ? value : ''}
        placeholder={placeholder}
        required={required}
        aria-invalid={Boolean(error)}
        {...describedBy(id, Boolean(error || hint))}
        onChange={(e) => form.set(path, e.target.value)}
      />
    </FieldShell>
  );
}

/** ISO date chosen with the themed DatePicker. */
export function DateField({ form, path, label, hint, required, className }: BaseProps) {
  const id = useId();
  const error = form.errors[path];
  const value = form.get(path);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <DatePicker
        id={id}
        value={typeof value === 'string' ? value : ''}
        invalid={Boolean(error)}
        ariaDescribedBy={error || hint ? `${id}-msg` : undefined}
        onChange={(iso) => form.set(path, iso)}
      />
    </FieldShell>
  );
}

/** Numeric input with an optional unit suffix (e.g. GBP, %). An empty field is stored as 0. */
export function NumberField({ form, path, label, hint, required, className, min = 0, step = 1, suffix }: BaseProps & { min?: number; step?: number; suffix?: string }) {
  const id = useId();
  const error = form.errors[path];
  const value = form.get(path);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <div className="ff__affix">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          step={step}
          value={typeof value === 'number' && !Number.isNaN(value) ? value : ''}
          required={required}
          aria-invalid={Boolean(error)}
          {...describedBy(id, Boolean(error || hint))}
          onChange={(e) => form.set(path, e.target.value === '' ? 0 : Number(e.target.value))}
        />
        {suffix && <span className="ff__suffix">{suffix}</span>}
      </div>
    </FieldShell>
  );
}

/** Choice from a fixed option list, using the themed Select. */
export function SelectField<V extends string>({ form, path, label, hint, required, className, options, onSelect }: BaseProps & {
  options: Option<V>[];
  /** Optional side effect after the value is set (e.g. adapt dependent fields). */
  onSelect?: (value: V) => void;
}) {
  const id = useId();
  const error = form.errors[path];
  const value = form.get(path);
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required} className={className}>
      <Select<V>
        id={id}
        value={typeof value === 'string' ? (value as V) : ''}
        options={options}
        invalid={Boolean(error)}
        ariaDescribedBy={error || hint ? `${id}-msg` : undefined}
        onChange={(v) => {
          form.set(path, v);
          onSelect?.(v);
        }}
      />
    </FieldShell>
  );
}

/** On/off switch for boolean flags. */
export function ToggleField({ form, path, label, hint, className }: Omit<BaseProps, 'required'>) {
  const id = useId();
  const checked = form.get(path) === true;
  return (
    <div className={`ff ff--toggle ${className ?? ''}`}>
      <label htmlFor={id} className="toggle">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => form.set(path, e.target.checked)} />
        <span className="toggle__track" aria-hidden>
          <span className="toggle__thumb" />
        </span>
        <span>
          <span className="toggle__label">{label}</span>
          {hint && <span className="ff__hint">{hint}</span>}
        </span>
      </label>
    </div>
  );
}

/** Fieldset with a title, optional description and a responsive grid of fields. */
export function FormSection({ title, description, children, actions }: { title: string; description?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <fieldset className="fsec">
      <div className="fsec__head">
        <div>
          <legend className="fsec__title">{title}</legend>
          {description && <p className="muted small">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="fsec__grid">{children}</div>
    </fieldset>
  );
}

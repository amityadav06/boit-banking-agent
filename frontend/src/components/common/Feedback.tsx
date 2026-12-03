/** Loading, error and empty states shared across the UI. */

import { ApiError } from '../../api/client';

/** Loading indicator, announced politely to screen readers. */
export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner__dot" aria-hidden />
      {label}
    </div>
  );
}

/** Error message plus, for API validation errors, the first few field problems. */
export function ErrorNotice({ error }: { error: Error }) {
  const details = error instanceof ApiError ? error.details : [];
  return (
    <div className="notice notice--danger" role="alert">
      <strong>{error.message}</strong>
      {details.length > 0 && (
        <ul>
          {details.slice(0, 8).map((d) => (
            <li key={`${d.path}-${d.message}`}>
              <code>{d.path || '(root)'}</code> — {d.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Placeholder shown when there is nothing to display yet. */
export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

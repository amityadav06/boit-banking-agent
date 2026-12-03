import { ApiError } from '../../api/client';

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner__dot" aria-hidden />
      {label}
    </div>
  );
}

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

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

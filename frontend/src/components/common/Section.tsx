import type { ReactNode } from 'react';

/** Titled content block with optional header actions. */
export function Section({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <header className="section__header">
        <h3>{title}</h3>
        {actions}
      </header>
      {children}
    </section>
  );
}

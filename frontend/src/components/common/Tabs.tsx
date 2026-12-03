/** Simple accessible tabs (role=tablist / tab / tabpanel). */

import type { ReactNode } from 'react';

/** A tab's key, label and optional count badge. */
export interface TabDef<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/** Tab strip; the parent owns the active key and renders the matching panel. */
export function Tabs<K extends string>({ tabs, active, onChange }: { tabs: TabDef<K>[]; active: K; onChange: (k: K) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          className={`tabs__tab ${active === t.key ? 'is-active' : ''}`}
          onClick={() => onChange(t.key)}
        >
          {t.label}
          {t.count !== undefined && <span className="tabs__count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Wrapper giving the active panel its tabpanel role. */
export function TabPanel({ children }: { children: ReactNode }) {
  return <div role="tabpanel">{children}</div>;
}

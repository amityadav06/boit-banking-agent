import type { ReactNode } from 'react';
import type { Tone } from '../../lib/format';

/** Small status label coloured by tone (green success, amber warning, red danger). */
export function Badge({ tone = 'neutral', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={`badge badge--${tone}`} title={title}>
      {children}
    </span>
  );
}

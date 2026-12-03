import type { FaultPlan } from '../../types';

/** A named failure scenario for the Failure simulation menu. */
export interface FaultPreset {
  id: string;
  label: string;
  faults: FaultPlan[];
}

/** Demo scenarios proving the retry (amber) and fallback (red) paths. */
export const FAULT_PRESETS: FaultPreset[] = [
  { id: 'none', label: 'No fault (normal run)', faults: [] },
  {
    id: 'transient-identity',
    label: 'Transient: Identity agent returns malformed output once',
    faults: [{ agent: 'IDENTITY_CONSISTENCY', mode: 'INVALID_OUTPUT', failAttempts: 1 }],
  },
  {
    id: 'transient-docs',
    label: 'Transient: Document agent throws twice',
    faults: [{ agent: 'DOCUMENT_COMPLETENESS', mode: 'THROW', failAttempts: 2 }],
  },
  {
    id: 'permanent-risk',
    label: 'Permanent: Risk agent unavailable',
    faults: [{ agent: 'RISK_INDICATOR', mode: 'THROW', failAttempts: 10 }],
  },
  {
    id: 'permanent-recommendation',
    label: 'Permanent: Recommendation agent unavailable',
    faults: [{ agent: 'RECOMMENDATION', mode: 'INVALID_OUTPUT', failAttempts: 10 }],
  },
];

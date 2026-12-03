import type { AgentExecutionResult } from '../types';
import type { Tone } from './format';

/** UI rule: green = done, amber = retried, red = failed (fallback used). */
export function agentStatusView(r: Pick<AgentExecutionResult, 'status' | 'attempts'>): { tone: Tone; label: string } {
  switch (r.status) {
    case 'SUCCEEDED':
      return { tone: 'success', label: 'Done' };
    case 'RETRIED_SUCCEEDED':
      return { tone: 'warning', label: `Retried · ${r.attempts} attempts` };
    case 'FAILED_FALLBACK':
      return { tone: 'danger', label: 'Failed · fallback used' };
  }
}

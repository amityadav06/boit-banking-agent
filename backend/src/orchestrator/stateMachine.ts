import type { RunStatus } from '../contracts/index.js';

/**
 * Allowed run state transitions. Anything not listed is a programming error.
 *
 *   PENDING → ANALYSING → RECOMMENDING → AWAITING_HUMAN_REVIEW → COMPLETED
 *                                     ↘ COMPLETED (auto-executed by policy)
 *   AWAITING_HUMAN_REVIEW → SUPERSEDED (a newer run replaced it)
 *   any non-terminal → FAILED
 */
const TRANSITIONS: Record<RunStatus, readonly RunStatus[]> = {
  PENDING: ['ANALYSING', 'FAILED'],
  ANALYSING: ['RECOMMENDING', 'FAILED'],
  RECOMMENDING: ['AWAITING_HUMAN_REVIEW', 'COMPLETED', 'FAILED'],
  AWAITING_HUMAN_REVIEW: ['COMPLETED', 'SUPERSEDED', 'FAILED'],
  COMPLETED: [],
  SUPERSEDED: [],
  FAILED: [],
};

export const TERMINAL_STATES: readonly RunStatus[] = ['COMPLETED', 'SUPERSEDED', 'FAILED'];

export class InvalidTransitionError extends Error {
  constructor(from: RunStatus, to: RunStatus) {
    super(`Invalid run transition ${from} → ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export function assertTransition(from: RunStatus, to: RunStatus): void {
  if (!TRANSITIONS[from].includes(to)) throw new InvalidTransitionError(from, to);
}

export const isTerminal = (s: RunStatus): boolean => TERMINAL_STATES.includes(s);

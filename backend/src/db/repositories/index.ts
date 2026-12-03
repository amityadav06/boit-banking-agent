/** Repository wiring. Repositories are the only code that runs SQL. */

import type { DB } from '../connection.js';
import { ActionRepository } from './actionRepository.js';
import { CaseRepository } from './caseRepository.js';
import { RunRepository } from './runRepository.js';
import type { RunEventBus } from '../../orchestrator/runEvents.js';

export { ActionRepository, CaseRepository, RunRepository };

export interface Repositories {
  cases: CaseRepository;
  runs: RunRepository;
  actions: ActionRepository;
}

/**
 * Create all repositories on one connection. The optional event bus lets `RunRepository`
 * publish each trace event after it is written (used for live streaming).
 */
export const createRepositories = (db: DB, bus?: RunEventBus): Repositories => ({
  cases: new CaseRepository(db),
  runs: new RunRepository(db, bus),
  actions: new ActionRepository(db),
});

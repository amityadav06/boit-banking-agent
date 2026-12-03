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

export const createRepositories = (db: DB, bus?: RunEventBus): Repositories => ({
  cases: new CaseRepository(db),
  runs: new RunRepository(db, bus),
  actions: new ActionRepository(db),
});

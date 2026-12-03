import type { DB } from '../connection.js';
import { ActionRepository } from './actionRepository.js';
import { CaseRepository } from './caseRepository.js';
import { RunRepository } from './runRepository.js';

export { ActionRepository, CaseRepository, RunRepository };

export interface Repositories {
  cases: CaseRepository;
  runs: RunRepository;
  actions: ActionRepository;
}

export const createRepositories = (db: DB): Repositories => ({
  cases: new CaseRepository(db),
  runs: new RunRepository(db),
  actions: new ActionRepository(db),
});

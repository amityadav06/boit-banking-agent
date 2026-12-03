import { env, resolveDatabasePath } from '../config/env.js';
import type { Repositories } from './repositories/index.js';
import { createRepositories } from './repositories/index.js';
import { openDatabase } from './connection.js';
import { loadSampleCases } from './sampleData.js';

/** Wipe all cases (runs/audit cascade) and insert the synthetic sample set. */
export function seedDatabase(repos: Repositories): number {
  const cases = loadSampleCases();
  repos.cases.deleteAll();
  for (const c of cases) repos.cases.create(c);
  return cases.length;
}

// CLI entry point: `npm run db:seed`
if (import.meta.url === `file://${process.argv[1]}`) {
  const dbPath = resolveDatabasePath(env.DATABASE_PATH);
  const db = openDatabase(dbPath);
  const count = seedDatabase(createRepositories(db));
  db.close();
  console.log(`Seeded ${count} synthetic cases into ${dbPath}`);
}

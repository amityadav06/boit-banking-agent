import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OnboardingCaseInput } from '../contracts/index.js';
import { OnboardingCaseInputSchema } from '../contracts/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** backend/src/db -> <repo>/sample-data */
export const SAMPLE_DATA_DIR = path.resolve(here, '../../../sample-data');

/** Load and validate every synthetic sample case. Throws on any invalid file. */
export function loadSampleCases(dir: string = SAMPLE_DATA_DIR): OnboardingCaseInput[] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => {
      const parsed = OnboardingCaseInputSchema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
      if (!parsed.success) throw new Error(`Invalid sample case ${file}: ${parsed.error.message}`);
      return parsed.data;
    });
}

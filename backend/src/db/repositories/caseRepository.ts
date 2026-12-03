import { randomUUID } from 'node:crypto';
import type { DB } from '../connection.js';
import type { CaseStatus, CaseSummary, OnboardingCase, OnboardingCaseInput } from '../../contracts/index.js';
import { CaseStatusSchema, CustomerTypeSchema, OnboardingCaseInputSchema } from '../../contracts/index.js';
import { nowIso } from '../../lib/time.js';
import type { CaseRow } from './rows.js';

export class CaseRepository {
  constructor(private readonly db: DB) {}

  create(input: OnboardingCaseInput): OnboardingCase {
    const now = nowIso();
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO cases (id, reference, customer_name, customer_type, status, data_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'NEW', ?, ?, ?)`,
      )
      .run(id, input.reference, input.customer.fullName, input.customer.customerType, JSON.stringify(input), now, now);
    return { ...input, id, status: 'NEW', createdAt: now, updatedAt: now };
  }

  existsByReference(reference: string): boolean {
    return this.db.prepare('SELECT 1 FROM cases WHERE reference = ?').get(reference) !== undefined;
  }

  findById(id: string): OnboardingCase | null {
    const row = this.db.prepare('SELECT * FROM cases WHERE id = ?').get(id) as CaseRow | undefined;
    return row ? toCase(row) : null;
  }

  list(): CaseSummary[] {
    const rows = this.db
      .prepare(
        `SELECT c.*, (
           SELECT json_extract(r.recommendation_json, '$.decision') FROM workflow_runs r
           WHERE r.case_id = c.id AND r.recommendation_json IS NOT NULL
           ORDER BY r.started_at DESC LIMIT 1
         ) AS latest_decision
         FROM cases c ORDER BY c.reference`,
      )
      .all() as Array<CaseRow & { latest_decision: string | null }>;
    return rows.map((r) => ({
      id: r.id,
      reference: r.reference,
      customerName: r.customer_name,
      customerType: CustomerTypeSchema.parse(r.customer_type),
      status: CaseStatusSchema.parse(r.status),
      latestRecommendation:
        r.latest_decision === 'APPROVE' || r.latest_decision === 'REJECT' || r.latest_decision === 'REFER'
          ? r.latest_decision
          : null,
      updatedAt: r.updated_at,
    }));
  }

  updateStatus(id: string, status: CaseStatus): void {
    this.db.prepare('UPDATE cases SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), id);
  }

  deleteAll(): void {
    this.db.prepare('DELETE FROM cases').run();
  }
}

function toCase(row: CaseRow): OnboardingCase {
  // Re-validate on read: protects agents from corrupted / hand-edited rows.
  const data = OnboardingCaseInputSchema.parse(JSON.parse(row.data_json));
  return {
    ...data,
    id: row.id,
    status: CaseStatusSchema.parse(row.status),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

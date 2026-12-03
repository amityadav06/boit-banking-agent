import type { DB } from '../connection.js';
import type { ActionRecord, ActionType, HumanDecision, HumanReviewRecord } from '../../contracts/index.js';
import { ActionTypeSchema, HumanDecisionSchema } from '../../contracts/index.js';
import type { ActionRow, ReviewRow } from './rows.js';

export interface ActionInsert {
  runId: string;
  caseId: string;
  actionType: ActionType;
  authorizationType: ActionRecord['authorizationType'];
  authorizedBy: string;
  justification: string;
  executedAt: string;
}

/** Executed actions and human review decisions. Writes are only made by actionExecutor / review service. */
export class ActionRepository {
  constructor(private readonly db: DB) {}

  insertAction(a: ActionInsert): ActionRecord {
    const info = this.db
      .prepare(
        `INSERT INTO actions (run_id, case_id, action_type, authorization_type, authorized_by, justification, executed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(a.runId, a.caseId, a.actionType, a.authorizationType, a.authorizedBy, a.justification, a.executedAt);
    return { id: Number(info.lastInsertRowid), ...a };
  }

  findActionByCase(caseId: string): ActionRecord | null {
    const row = this.db.prepare('SELECT * FROM actions WHERE case_id = ?').get(caseId) as ActionRow | undefined;
    return row ? toAction(row) : null;
  }

  listActionsByRun(runId: string): ActionRecord[] {
    return (this.db.prepare('SELECT * FROM actions WHERE run_id = ? ORDER BY id').all(runId) as ActionRow[]).map(toAction);
  }

  insertReview(r: Omit<HumanReviewRecord, 'id'>): HumanReviewRecord {
    const info = this.db
      .prepare(
        `INSERT INTO human_reviews (run_id, reviewer, decision, agrees_with_recommendation, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(r.runId, r.reviewer, r.decision, r.agreesWithRecommendation ? 1 : 0, r.comment, r.createdAt);
    return { id: Number(info.lastInsertRowid), ...r };
  }

  listReviewsByRun(runId: string): HumanReviewRecord[] {
    const rows = this.db.prepare('SELECT * FROM human_reviews WHERE run_id = ? ORDER BY id').all(runId) as ReviewRow[];
    return rows.map((r) => ({
      id: r.id,
      runId: r.run_id,
      reviewer: r.reviewer,
      decision: HumanDecisionSchema.parse(r.decision) satisfies HumanDecision,
      agreesWithRecommendation: r.agrees_with_recommendation === 1,
      comment: r.comment,
      createdAt: r.created_at,
    }));
  }
}

function toAction(row: ActionRow): ActionRecord {
  return {
    id: row.id,
    runId: row.run_id,
    caseId: row.case_id,
    actionType: ActionTypeSchema.parse(row.action_type),
    authorizationType: row.authorization_type === 'HUMAN' ? 'HUMAN' : 'AUTONOMY_POLICY',
    authorizedBy: row.authorized_by,
    justification: row.justification,
    executedAt: row.executed_at,
  };
}

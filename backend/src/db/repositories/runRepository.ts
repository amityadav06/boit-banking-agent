import type { DB } from '../connection.js';
import type {
  AgentAuditRecord,
  AgentExecutionResult,
  AgentName,
  AttemptStatus,
  AutonomyMode,
  PolicyEvaluation,
  RecommendationOutput,
  RunStatus,
  TraceEvent,
  TraceEventType,
  WorkflowRun,
} from '../../contracts/index.js';
import {
  AgentExecutionStatusSchema,
  AgentNameSchema,
  AttemptStatusSchema,
  AutonomyModeSchema,
  RecommendationOutputSchema,
  RunStatusSchema,
  TraceEventTypeSchema,
} from '../../contracts/index.js';
import { nowIso } from '../../lib/time.js';
import type { RunEventBus } from '../../orchestrator/runEvents.js';
import type { AgentResultRow, AuditRow, RunRow, TraceRow } from './rows.js';

export interface AuditInsert {
  runId: string;
  agent: AgentName;
  attempt: number;
  status: AttemptStatus;
  inputHash: string;
  output: unknown;
  error: string | null;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
}

/** Persistence for workflow runs, agent results, the per-attempt audit log and the trace. */
export class RunRepository {
  constructor(
    private readonly db: DB,
    private readonly bus?: RunEventBus,
  ) {}

  create(id: string, caseId: string, mode: AutonomyMode): WorkflowRun {
    const startedAt = nowIso();
    this.db
      .prepare(`INSERT INTO workflow_runs (id, case_id, autonomy_mode, status, started_at) VALUES (?, ?, ?, 'PENDING', ?)`)
      .run(id, caseId, mode, startedAt);
    return {
      id,
      caseId,
      autonomyMode: mode,
      status: 'PENDING',
      recommendation: null,
      policy: null,
      error: null,
      startedAt,
      completedAt: null,
    };
  }

  findById(id: string): WorkflowRun | null {
    const row = this.db.prepare('SELECT * FROM workflow_runs WHERE id = ?').get(id) as RunRow | undefined;
    return row ? toRun(row) : null;
  }

  listByCase(caseId: string): WorkflowRun[] {
    const rows = this.db
      .prepare('SELECT * FROM workflow_runs WHERE case_id = ? ORDER BY started_at DESC, rowid DESC')
      .all(caseId) as RunRow[];
    return rows.map(toRun);
  }

  findActiveByCase(caseId: string): WorkflowRun | null {
    const row = this.db
      .prepare(
        `SELECT * FROM workflow_runs WHERE case_id = ?
         AND status IN ('PENDING','ANALYSING','RECOMMENDING','AWAITING_HUMAN_REVIEW')
         ORDER BY started_at DESC LIMIT 1`,
      )
      .get(caseId) as RunRow | undefined;
    return row ? toRun(row) : null;
  }

  updateStatus(id: string, status: RunStatus, opts: { error?: string; completed?: boolean } = {}): void {
    this.db
      .prepare(
        `UPDATE workflow_runs SET status = ?, error = COALESCE(?, error),
         completed_at = CASE WHEN ? THEN ? ELSE completed_at END WHERE id = ?`,
      )
      .run(status, opts.error ?? null, opts.completed ? 1 : 0, nowIso(), id);
  }

  saveRecommendation(id: string, rec: RecommendationOutput): void {
    this.db.prepare('UPDATE workflow_runs SET recommendation_json = ? WHERE id = ?').run(JSON.stringify(rec), id);
  }

  savePolicy(id: string, policy: PolicyEvaluation): void {
    this.db.prepare('UPDATE workflow_runs SET policy_json = ? WHERE id = ?').run(JSON.stringify(policy), id);
  }

  // ---- agent results ----
  saveAgentResult(runId: string, r: AgentExecutionResult): void {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO agent_results
         (run_id, agent, status, attempts, degraded, errors_json, output_json, duration_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(runId, r.agent, r.status, r.attempts, r.degraded ? 1 : 0, JSON.stringify(r.errors), JSON.stringify(r.output), r.durationMs);
  }

  listAgentResults(runId: string): AgentExecutionResult[] {
    const rows = this.db.prepare('SELECT * FROM agent_results WHERE run_id = ?').all(runId) as AgentResultRow[];
    return rows.map((r) => ({
      agent: AgentNameSchema.parse(r.agent),
      status: AgentExecutionStatusSchema.parse(r.status),
      attempts: r.attempts,
      degraded: r.degraded === 1,
      errors: JSON.parse(r.errors_json) as string[],
      // Stored outputs were schema-validated before being persisted.
      output: JSON.parse(r.output_json) as AgentExecutionResult['output'],
      durationMs: r.duration_ms,
    }));
  }

  // ---- audit (append-only) ----
  insertAudit(a: AuditInsert): void {
    this.db
      .prepare(
        `INSERT INTO agent_audit (run_id, agent, attempt, status, input_hash, output_json, error, started_at, finished_at, duration_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        a.runId,
        a.agent,
        a.attempt,
        a.status,
        a.inputHash,
        a.output === undefined ? null : JSON.stringify(a.output),
        a.error,
        a.startedAt,
        a.finishedAt,
        a.durationMs,
      );
  }

  listAudit(runId: string): AgentAuditRecord[] {
    const rows = this.db.prepare('SELECT * FROM agent_audit WHERE run_id = ? ORDER BY id').all(runId) as AuditRow[];
    return rows.map((r) => ({
      id: r.id,
      runId: r.run_id,
      agent: AgentNameSchema.parse(r.agent),
      attempt: r.attempt,
      status: AttemptStatusSchema.parse(r.status),
      inputHash: r.input_hash,
      output: r.output_json === null ? null : (JSON.parse(r.output_json) as unknown),
      error: r.error,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      durationMs: r.duration_ms,
    }));
  }

  // ---- trace ----
  appendTrace(
    runId: string,
    type: TraceEventType,
    message: string,
    agent: AgentName | null = null,
    payload: Record<string, unknown> | null = null,
  ): TraceEvent {
    // seq is computed inside the INSERT so concurrent agents in one run never collide.
    const row = this.db
      .prepare(
        `INSERT INTO trace_events (run_id, seq, type, agent, message, payload_json, created_at)
         VALUES (?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM trace_events WHERE run_id = ?), ?, ?, ?, ?, ?)
         RETURNING *`,
      )
      .get(runId, runId, type, agent, message, payload ? JSON.stringify(payload) : null, nowIso()) as TraceRow;
    const event = toTrace(row);
    // Publish only after the event is durably written.
    this.bus?.publish(event);
    return event;
  }

  /** Mark runs that were executing when the process stopped as FAILED (they cannot resume). */
  failInterruptedRuns(reason: string): string[] {
    const rows = this.db
      .prepare(`SELECT id FROM workflow_runs WHERE status IN ('PENDING','ANALYSING','RECOMMENDING')`)
      .all() as Array<{ id: string }>;
    for (const { id } of rows) {
      this.updateStatus(id, 'FAILED', { error: reason, completed: true });
      this.appendTrace(id, 'RUN_FAILED', `${reason}. No action was executed.`);
    }
    return rows.map((r) => r.id);
  }

  listTrace(runId: string): TraceEvent[] {
    const rows = this.db.prepare('SELECT * FROM trace_events WHERE run_id = ? ORDER BY seq').all(runId) as TraceRow[];
    return rows.map(toTrace);
  }
}

function toTrace(r: TraceRow): TraceEvent {
  return {
    id: r.id,
    runId: r.run_id,
    seq: r.seq,
    type: TraceEventTypeSchema.parse(r.type),
    agent: r.agent === null ? null : AgentNameSchema.parse(r.agent),
    message: r.message,
    payload: r.payload_json === null ? null : (JSON.parse(r.payload_json) as Record<string, unknown>),
    createdAt: r.created_at,
  };
}

function toRun(row: RunRow): WorkflowRun {
  return {
    id: row.id,
    caseId: row.case_id,
    autonomyMode: AutonomyModeSchema.parse(row.autonomy_mode),
    status: RunStatusSchema.parse(row.status),
    recommendation: row.recommendation_json ? RecommendationOutputSchema.parse(JSON.parse(row.recommendation_json)) : null,
    policy: row.policy_json ? (JSON.parse(row.policy_json) as PolicyEvaluation) : null,
    error: row.error,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

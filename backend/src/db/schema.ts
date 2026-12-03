/**
 * Versioned, forward-only migrations. Applied in order on start-up and recorded in
 * `schema_migrations`, so the schema is reproducible from an empty database.
 */
export interface Migration {
  version: number;
  name: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE cases (
        id            TEXT PRIMARY KEY,
        reference     TEXT NOT NULL UNIQUE,
        customer_name TEXT NOT NULL,
        customer_type TEXT NOT NULL,
        status        TEXT NOT NULL CHECK (status IN ('NEW','IN_REVIEW','AWAITING_DECISION','APPROVED','REJECTED')),
        data_json     TEXT NOT NULL,
        created_at    TEXT NOT NULL,
        updated_at    TEXT NOT NULL
      );

      CREATE TABLE workflow_runs (
        id                  TEXT PRIMARY KEY,
        case_id             TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        autonomy_mode       TEXT NOT NULL CHECK (autonomy_mode IN ('HUMAN_APPROVAL_REQUIRED','EXCEPTION_ONLY')),
        status              TEXT NOT NULL,
        recommendation_json TEXT,
        policy_json         TEXT,
        error               TEXT,
        started_at          TEXT NOT NULL,
        completed_at        TEXT
      );
      CREATE INDEX idx_runs_case ON workflow_runs(case_id, started_at);

      -- Final, consolidated result per agent per run (what was handed downstream).
      CREATE TABLE agent_results (
        run_id      TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
        agent       TEXT NOT NULL,
        status      TEXT NOT NULL,
        attempts    INTEGER NOT NULL,
        degraded    INTEGER NOT NULL,
        errors_json TEXT NOT NULL,
        output_json TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        PRIMARY KEY (run_id, agent)
      );

      -- Append-only audit log: one row per agent ATTEMPT (incl. failures and fallbacks).
      CREATE TABLE agent_audit (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id      TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
        agent       TEXT NOT NULL,
        attempt     INTEGER NOT NULL,
        status      TEXT NOT NULL CHECK (status IN ('SUCCEEDED','FAILED','FALLBACK')),
        input_hash  TEXT NOT NULL,
        output_json TEXT,
        error       TEXT,
        started_at  TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        duration_ms INTEGER NOT NULL
      );
      CREATE INDEX idx_audit_run ON agent_audit(run_id);

      CREATE TABLE trace_events (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id       TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
        seq          INTEGER NOT NULL,
        type         TEXT NOT NULL,
        agent        TEXT,
        message      TEXT NOT NULL,
        payload_json TEXT,
        created_at   TEXT NOT NULL,
        UNIQUE (run_id, seq)
      );

      -- Executed business actions. Only actionExecutor writes here.
      CREATE TABLE actions (
        id                 INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id             TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
        case_id            TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
        action_type        TEXT NOT NULL CHECK (action_type IN ('APPROVE_ONBOARDING','REJECT_ONBOARDING')),
        authorization_type TEXT NOT NULL CHECK (authorization_type IN ('AUTONOMY_POLICY','HUMAN')),
        authorized_by      TEXT NOT NULL,
        justification      TEXT NOT NULL,
        executed_at        TEXT NOT NULL,
        UNIQUE (case_id) -- idempotency: a case can be actioned at most once
      );

      CREATE TABLE human_reviews (
        id                          INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id                      TEXT NOT NULL REFERENCES workflow_runs(id) ON DELETE CASCADE,
        reviewer                    TEXT NOT NULL,
        decision                    TEXT NOT NULL CHECK (decision IN ('APPROVE','REJECT')),
        agrees_with_recommendation  INTEGER NOT NULL,
        comment                     TEXT NOT NULL,
        created_at                  TEXT NOT NULL
      );
    `,
  },
];

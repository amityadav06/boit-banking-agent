/** Raw row shapes as returned by SQLite. Kept private to the repository layer. */
export interface CaseRow {
  id: string;
  reference: string;
  customer_name: string;
  customer_type: string;
  status: string;
  data_json: string;
  created_at: string;
  updated_at: string;
}

export interface RunRow {
  id: string;
  case_id: string;
  autonomy_mode: string;
  status: string;
  recommendation_json: string | null;
  policy_json: string | null;
  error: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface AgentResultRow {
  run_id: string;
  agent: string;
  status: string;
  attempts: number;
  degraded: number;
  errors_json: string;
  output_json: string;
  duration_ms: number;
}

export interface AuditRow {
  id: number;
  run_id: string;
  agent: string;
  attempt: number;
  status: string;
  input_hash: string;
  output_json: string | null;
  error: string | null;
  started_at: string;
  finished_at: string;
  duration_ms: number;
}

export interface TraceRow {
  id: number;
  run_id: string;
  seq: number;
  type: string;
  agent: string | null;
  message: string;
  payload_json: string | null;
  created_at: string;
}

export interface ActionRow {
  id: number;
  run_id: string;
  case_id: string;
  action_type: string;
  authorization_type: string;
  authorized_by: string;
  justification: string;
  executed_at: string;
}

export interface ReviewRow {
  id: number;
  run_id: string;
  reviewer: string;
  decision: string;
  agrees_with_recommendation: number;
  comment: string;
  created_at: string;
}

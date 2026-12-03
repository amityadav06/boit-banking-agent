import type { Repositories } from '../db/repositories/index.js';
import type { AgentExecutionResult, RunDetail } from '../contracts/index.js';
import { notFound } from '../lib/errors.js';
import type { ResultsMap } from './workflow.js';

export function setResult(results: ResultsMap, r: AgentExecutionResult): void {
  // Each result is keyed by its own agent name, so the correlation holds by construction.
  (results as Record<string, AgentExecutionResult>)[r.agent] = r;
}

/** Read model: assemble everything the UI needs for one run. */
export function getRunDetail(repos: Repositories, runId: string): RunDetail {
  const run = repos.runs.findById(runId);
  if (!run) throw notFound('Run');
  const agentResults: ResultsMap = {};
  for (const r of repos.runs.listAgentResults(runId)) setResult(agentResults, r);
  return {
    run,
    agentResults,
    audit: repos.runs.listAudit(runId),
    trace: repos.runs.listTrace(runId),
    actions: repos.actions.listActionsByRun(runId),
    reviews: repos.actions.listReviewsByRun(runId),
  };
}

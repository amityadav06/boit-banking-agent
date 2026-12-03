import { randomUUID } from 'node:crypto';
import type { ActionExecutor } from '../actions/actionExecutor.js';
import type { AgentRegistry } from '../agents/index.js';
import { evaluateAutonomyPolicy } from '../autonomy/policy.js';
import type {
  AgentExecutionResult,
  AgentName,
  HumanReviewRequest,
  OnboardingCase,
  RunDetail,
  RunStatus,
  StartRunRequest,
  WorkflowRun,
} from '../contracts/index.js';
import { decisionToAction } from '../contracts/index.js';
import type { Repositories } from '../db/repositories/index.js';
import type { LLMProvider } from '../llm/index.js';
import { AppError, badRequest, conflict, errorMessage, notFound } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import type { RetryPolicy } from './agentRunner.js';
import { runAgent } from './agentRunner.js';
import { getRunDetail, setResult } from './runQueries.js';
import { assertTransition, isTerminal } from './stateMachine.js';
import type { AnyWorkflowNode, HandoffContext, ResultsMap, WorkflowNode } from './workflow.js';
import { onboardingWorkflow, validateWorkflow } from './workflow.js';

export interface SupervisorConfig {
  retry: RetryPolicy;
  autoExecuteMinConfidence: number;
}

export interface SupervisorDeps {
  repos: Repositories;
  agents: AgentRegistry;
  llm: LLMProvider;
  executor: ActionExecutor;
  config: SupervisorConfig;
  workflow?: readonly AnyWorkflowNode[];
}

/** Minimum justification length when a human overrides the AI recommendation. */
export const OVERRIDE_COMMENT_MIN_LENGTH = 10;

/**
 * The Supervisor owns the workflow: it schedules agents according to the workflow graph,
 * performs controlled hand-offs, drives the run state machine, consults the autonomy
 * policy and — only when authorised — delegates to the ActionExecutor.
 *
 * Termination conditions:
 *  1. every node has a terminal result (genuine or fallback);
 *  2. a scheduling wave makes no progress (deadlock guard) → FAILED;
 *  3. the run parks in AWAITING_HUMAN_REVIEW until a reviewer decides;
 *  4. any unexpected orchestrator error → FAILED with no action executed.
 */
export class Supervisor {
  private readonly workflow: readonly AnyWorkflowNode[];

  constructor(private readonly deps: SupervisorDeps) {
    this.workflow = deps.workflow ?? onboardingWorkflow;
    validateWorkflow(this.workflow);
  }

  /** Start a run and wait for it to stop executing (used by tests and scripts). */
  async startRun(caseId: string, request: StartRunRequest): Promise<RunDetail> {
    return this.beginRun(caseId, request).done;
  }

  /**
   * Validate and create a run synchronously, then execute the workflow in the background.
   * Callers get the run id immediately and follow progress via the trace event stream.
   * `done` never rejects: failures are captured as a FAILED run.
   */
  beginRun(caseId: string, request: StartRunRequest): { run: WorkflowRun; done: Promise<RunDetail> } {
    const { repos } = this.deps;
    const kase = repos.cases.findById(caseId);
    if (!kase) throw notFound('Case');
    if (kase.status === 'APPROVED' || kase.status === 'REJECTED') {
      throw conflict(`Case ${kase.reference} is already ${kase.status.toLowerCase()}`);
    }

    const active = repos.runs.findActiveByCase(caseId);
    if (active && active.status !== 'AWAITING_HUMAN_REVIEW') throw conflict('A review is already in progress for this case');

    const runId = randomUUID();
    const run = repos.runs.create(runId, caseId, request.autonomyMode);
    if (active) {
      this.transition(active, 'SUPERSEDED', { completed: true });
      repos.runs.appendTrace(active.id, 'STATE_TRANSITION', `Superseded by run ${runId}`);
    }
    repos.runs.appendTrace(runId, 'RUN_STARTED', `Review started for ${kase.reference} in ${request.autonomyMode} mode`, null, {
      autonomyMode: request.autonomyMode,
      llmProvider: this.deps.llm.name,
      faults: request.faults ?? [],
    });
    repos.cases.updateStatus(caseId, 'IN_REVIEW');

    const snapshot = { ...run };
    const done = this.execute(run, kase, request);
    return { run: snapshot, done };
  }

  /** Fail runs left executing by a previous process and release their cases. */
  recoverInterruptedRuns(): number {
    const { repos } = this.deps;
    const ids = repos.runs.failInterruptedRuns('Run interrupted by a server restart');
    for (const id of ids) {
      const run = repos.runs.findById(id);
      if (run && !repos.actions.findActionByCase(run.caseId)) repos.cases.updateStatus(run.caseId, 'NEW');
    }
    return ids.length;
  }

  private async execute(run: WorkflowRun, kase: OnboardingCase, request: StartRunRequest): Promise<RunDetail> {
    const { repos } = this.deps;
    const runId = run.id;
    const caseId = kase.id;
    try {
      const results = await this.executeGraph(run, { kase, results: {} }, request);
      this.decideAndHandOff(run, results);
    } catch (err) {
      const msg = errorMessage(err);
      logger.error({ err, runId }, 'Workflow run failed');
      if (!isTerminal(run.status)) this.transition(run, 'FAILED', { error: msg, completed: true });
      const actioned = repos.actions.findActionByCase(caseId) !== null;
      repos.runs.appendTrace(runId, 'RUN_FAILED', `Run failed: ${msg}.${actioned ? '' : ' No action was executed.'}`);
      if (!actioned) repos.cases.updateStatus(caseId, 'NEW');
    }
    return getRunDetail(repos, runId);
  }

  /** Record a human decision and hand it to the ActionExecutor. */
  recordHumanReview(runId: string, review: HumanReviewRequest): RunDetail {
    const { repos, executor } = this.deps;
    const run = repos.runs.findById(runId);
    if (!run) throw notFound('Run');
    if (run.status !== 'AWAITING_HUMAN_REVIEW') throw conflict(`Run is ${run.status}, not awaiting review`);

    const recommended = run.recommendation?.decision ?? 'REFER';
    // A justification is required whenever the human is the one forming the decision:
    // deciding a case the AI referred, or overriding the AI.
    const humanFormsDecision = recommended === 'REFER' || recommended !== review.decision;
    const agrees = recommended === review.decision;
    if (humanFormsDecision && review.comment.length < OVERRIDE_COMMENT_MIN_LENGTH) {
      throw badRequest(
        recommended === 'REFER'
          ? `Deciding a referred case requires a justification of at least ${OVERRIDE_COMMENT_MIN_LENGTH} characters`
          : `Overriding the ${recommended} recommendation requires a justification of at least ${OVERRIDE_COMMENT_MIN_LENGTH} characters`,
      );
    }

    repos.actions.insertReview({
      runId,
      reviewer: review.reviewer,
      decision: review.decision,
      agreesWithRecommendation: agrees,
      comment: review.comment,
      createdAt: new Date().toISOString(),
    });
    repos.runs.appendTrace(runId, 'HUMAN_REVIEW_RECORDED', `${review.reviewer} decided ${review.decision}${agrees ? '' : ` (override of ${recommended})`}`, null, {
      reviewer: review.reviewer,
      decision: review.decision,
      agreesWithRecommendation: agrees,
    });

    executor.execute({
      runId,
      caseId: run.caseId,
      actionType: decisionToAction(review.decision),
      authorization: { type: 'HUMAN', reviewer: review.reviewer },
      justification: review.comment || `Reviewer confirmed ${recommended} recommendation`,
    });
    this.transition(run, 'COMPLETED', { completed: true });
    repos.runs.appendTrace(runId, 'RUN_COMPLETED', 'Run completed after human review');
    return getRunDetail(repos, runId);
  }

  // ---------------------------------------------------------------------------

  /** Schedule nodes in dependency "waves"; nodes in the same wave run in parallel. */
  private async executeGraph(run: WorkflowRun, ctx: HandoffContext, request: StartRunRequest): Promise<ResultsMap> {
    const pending = new Map<AgentName, AnyWorkflowNode>(this.workflow.map((n) => [n.agent, n]));
    const maxWaves = this.workflow.length;

    for (let wave = 1; pending.size > 0; wave++) {
      if (wave > maxWaves) throw new AppError('Workflow exceeded maximum number of waves', 500, 'WORKFLOW_LIMIT');
      const ready = [...pending.values()].filter((n) => n.dependsOn.every((d) => ctx.results[d] !== undefined));
      if (ready.length === 0) throw new AppError('Workflow deadlock: no runnable nodes', 500, 'WORKFLOW_DEADLOCK');

      const phase = ready[0]?.phase ?? 'ANALYSING';
      if (run.status !== phase) this.transition(run, phase);

      const results = await Promise.all(ready.map((node) => this.executeNode(node as WorkflowNode<AgentName>, run, ctx, request)));
      for (const r of results) {
        setResult(ctx.results, r);
        pending.delete(r.agent);
      }
    }
    return ctx.results;
  }

  private async executeNode<K extends AgentName>(
    node: WorkflowNode<K>,
    run: WorkflowRun,
    ctx: HandoffContext,
    request: StartRunRequest,
  ): Promise<AgentExecutionResult<K>> {
    const { repos, agents, llm, config } = this.deps;
    const agent = agents[node.agent];
    const input = node.selectInput(ctx); // controlled hand-off (throws HandoffError if upstream missing)
    repos.runs.appendTrace(run.id, 'HANDOFF', `Supervisor → ${node.agent}${node.dependsOn.length ? ` (inputs from ${node.dependsOn.join(', ')})` : ''}`, node.agent, {
      goal: agent.goal,
      dependsOn: [...node.dependsOn],
    });
    const result = await runAgent(agent, input, {
      runId: run.id,
      llm,
      runs: repos.runs,
      retry: config.retry,
      fault: request.faults?.find((f) => f.agent === node.agent),
    });
    repos.runs.saveAgentResult(run.id, result);
    return result;
  }

  /** Separation of concerns: the recommendation is advice; the policy decides if it may be executed. */
  private decideAndHandOff(run: WorkflowRun, results: ResultsMap): void {
    const { repos, executor, config } = this.deps;
    const rec = results.RECOMMENDATION;
    if (!rec) throw new AppError('Workflow finished without a recommendation', 500, 'NO_RECOMMENDATION');
    repos.runs.saveRecommendation(run.id, rec.output);

    const allResults = Object.values(results) as AgentExecutionResult[];
    const policy = evaluateAutonomyPolicy({
      mode: run.autonomyMode,
      recommendation: rec.output,
      agentResults: allResults,
      riskOutput: results.RISK_INDICATOR && !results.RISK_INDICATOR.degraded ? results.RISK_INDICATOR.output : null,
      minConfidence: config.autoExecuteMinConfidence,
    });
    const { action, ...evaluation } = policy;
    repos.runs.savePolicy(run.id, evaluation);
    repos.runs.appendTrace(run.id, 'POLICY_EVALUATED', policy.autoExecute ? `Policy permits automatic ${action}` : 'Policy requires human review', null, {
      ...evaluation,
    });

    if (policy.autoExecute && action) {
      executor.execute({
        runId: run.id,
        caseId: run.caseId,
        actionType: action,
        authorization: { type: 'AUTONOMY_POLICY', policyVersion: policy.policyVersion },
        justification: rec.output.explanation,
      });
      this.transition(run, 'COMPLETED', { completed: true });
      repos.runs.appendTrace(run.id, 'RUN_COMPLETED', `Run completed autonomously (${rec.output.decision})`);
      return;
    }

    this.transition(run, 'AWAITING_HUMAN_REVIEW');
    repos.cases.updateStatus(run.caseId, 'AWAITING_DECISION');
    repos.runs.appendTrace(run.id, 'HUMAN_REVIEW_REQUESTED', `Awaiting human decision on ${rec.output.decision} recommendation`);
  }

  private transition(run: WorkflowRun, to: RunStatus, opts: { error?: string; completed?: boolean } = {}): void {
    assertTransition(run.status, to);
    const from = run.status;
    this.deps.repos.runs.updateStatus(run.id, to, opts);
    run.status = to;
    this.deps.repos.runs.appendTrace(run.id, 'STATE_TRANSITION', `${from} → ${to}`, null, { from, to });
  }
}

import type { DB } from '../db/connection.js';
import type { Repositories } from '../db/repositories/index.js';
import type { ActionRecord, ActionType, CaseStatus, OnboardingCase } from '../contracts/index.js';
import { conflict, notFound } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { nowIso } from '../lib/time.js';

/** Who allowed an action: a named policy version, or a named human reviewer. Required on every action. */
export type ActionAuthorization =
  | { type: 'AUTONOMY_POLICY'; policyVersion: string }
  | { type: 'HUMAN'; reviewer: string };

/** A request to change a case outcome, with its authorisation and justification. */
export interface ExecuteActionCommand {
  runId: string;
  caseId: string;
  actionType: ActionType;
  authorization: ActionAuthorization;
  justification: string;
}

/**
 * Side effects per action type. In production these would call downstream systems
 * (core banking account provisioning, customer notifications). Here they are stubs.
 */
export type ActionHandler = (c: OnboardingCase) => void;

const defaultHandlers: Record<ActionType, ActionHandler> = {
  APPROVE_ONBOARDING: (c) => logger.info({ caseRef: c.reference }, '[stub] would provision account and notify customer'),
  REJECT_ONBOARDING: (c) => logger.info({ caseRef: c.reference }, '[stub] would send decline notice'),
};

const RESULTING_STATUS: Record<ActionType, CaseStatus> = {
  APPROVE_ONBOARDING: 'APPROVED',
  REJECT_ONBOARDING: 'REJECTED',
};

/**
 * THE ONLY component allowed to change a case's business outcome.
 * Agents produce recommendations; the supervisor asks the policy whether a recommendation
 * may be executed; only then does this executor act — with an explicit authorisation
 * (policy version or named human) recorded alongside the action.
 *
 * Guarantees: authorised, idempotent (one action per case, DB-enforced), atomic, audited.
 */
export class ActionExecutor {
  constructor(
    private readonly db: DB,
    private readonly repos: Repositories,
    private readonly handlers: Record<ActionType, ActionHandler> = defaultHandlers,
  ) {}

  execute(cmd: ExecuteActionCommand): ActionRecord {
    const record = this.db.transaction((): { record: ActionRecord; kase: OnboardingCase } => {
      const kase = this.repos.cases.findById(cmd.caseId);
      if (!kase) throw notFound('Case');
      const run = this.repos.runs.findById(cmd.runId);
      if (!run || run.caseId !== cmd.caseId) throw notFound('Run');
      if (kase.status === 'APPROVED' || kase.status === 'REJECTED' || this.repos.actions.findActionByCase(cmd.caseId)) {
        throw conflict(`Case ${kase.reference} has already been actioned`);
      }

      const authorizedBy =
        cmd.authorization.type === 'HUMAN' ? cmd.authorization.reviewer : cmd.authorization.policyVersion;
      const inserted = this.repos.actions.insertAction({
        runId: cmd.runId,
        caseId: cmd.caseId,
        actionType: cmd.actionType,
        authorizationType: cmd.authorization.type,
        authorizedBy,
        justification: cmd.justification,
        executedAt: nowIso(),
      });
      this.repos.cases.updateStatus(cmd.caseId, RESULTING_STATUS[cmd.actionType]);
      this.repos.runs.appendTrace(cmd.runId, 'ACTION_EXECUTED', `${cmd.actionType} executed (authorised by ${cmd.authorization.type}: ${authorizedBy})`, null, {
        actionId: inserted.id,
        actionType: cmd.actionType,
        authorization: cmd.authorization,
      });
      return { record: inserted, kase };
    })();

    // Side effect runs only after the action is durably recorded.
    this.handlers[cmd.actionType](record.kase);
    return record.record;
  }
}

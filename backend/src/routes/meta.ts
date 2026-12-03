import { Router } from 'express';
import type { Container } from '../container.js';
import { describeAgents } from '../agents/index.js';
import { POLICY_VERSION } from '../autonomy/policy.js';
import { loadSampleCases } from '../db/sampleData.js';
import { seedDatabase } from '../db/seed.js';
import { AppError } from '../lib/errors.js';
import { onboardingWorkflow } from '../orchestrator/workflow.js';

export function metaRouter(c: Container): Router {
  const r = Router();

  r.get('/health', (_req, res) => {
    c.db.prepare('SELECT 1').get();
    res.json({ status: 'ok', llmProvider: c.llm.name });
  });

  /** Transparency endpoint: agent goals, workflow graph and policy version. */
  r.get('/agents', (_req, res) => {
    res.json({
      agents: describeAgents(c.agents),
      workflow: onboardingWorkflow.map((n) => ({ agent: n.agent, phase: n.phase, dependsOn: n.dependsOn })),
      policyVersion: POLICY_VERSION,
      llmProvider: c.llm.name,
    });
  });

  /** Synthetic sample cases, used by the UI as starting points for new cases. */
  r.get('/samples', (_req, res) => {
    res.json(loadSampleCases());
  });

  /** Demo helper: restore the synthetic sample data. Disabled in production. */
  r.post('/admin/reset', (_req, res) => {
    if (!c.allowAdmin) throw new AppError('Not available', 404, 'NOT_FOUND');
    res.json({ seeded: seedDatabase(c.repos) });
  });

  return r;
}

import { Router } from 'express';
import type { Container } from '../container.js';
import { HumanReviewRequestSchema } from '../contracts/index.js';
import { getRunDetail } from '../orchestrator/runQueries.js';
import { parseBody } from './validate.js';

export function runsRouter(c: Container): Router {
  const r = Router();

  r.get('/:id', (req, res) => {
    res.json(getRunDetail(c.repos, req.params.id));
  });

  r.post('/:id/review', (req, res) => {
    const review = parseBody(HumanReviewRequestSchema, req.body);
    res.json(c.supervisor.recordHumanReview(req.params.id, review));
  });

  return r;
}

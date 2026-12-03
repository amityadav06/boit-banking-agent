import { Router } from 'express';
import type { Container } from '../container.js';
import { OnboardingCaseInputSchema, StartRunRequestSchema } from '../contracts/index.js';
import { conflict, notFound } from '../lib/errors.js';
import { parseBody } from './validate.js';

export function casesRouter(c: Container): Router {
  const r = Router();

  r.get('/', (_req, res) => {
    res.json(c.repos.cases.list());
  });

  r.post('/', (req, res) => {
    const input = parseBody(OnboardingCaseInputSchema, req.body);
    if (c.repos.cases.existsByReference(input.reference)) throw conflict(`Case ${input.reference} already exists`);
    res.status(201).json(c.repos.cases.create(input));
  });

  r.get('/:id', (req, res) => {
    const kase = c.repos.cases.findById(req.params.id);
    if (!kase) throw notFound('Case');
    res.json(kase);
  });

  r.get('/:id/runs', (req, res) => {
    if (!c.repos.cases.findById(req.params.id)) throw notFound('Case');
    res.json(c.repos.runs.listByCase(req.params.id));
  });

  r.post('/:id/runs', async (req, res) => {
    const request = parseBody(StartRunRequestSchema, req.body);
    const detail = await c.supervisor.startRun(req.params.id, request);
    res.status(201).json(detail);
  });

  return r;
}

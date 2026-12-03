import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { sample, testContainer } from './helpers.js';

describe('HTTP API', () => {
  const setup = () => {
    const c = testContainer();
    return { c, app: createApp(c) };
  };

  it('rejects uploads not flagged as synthetic', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/cases').send({ ...sample('CASE-1001'), synthetic: false });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body.error.details)).toMatch(/synthetic/i);
  });

  it('creates a case, runs a review, and completes it through human approval', async () => {
    const { app } = setup();
    const created = await request(app).post('/api/cases').send(sample('CASE-1006')).expect(201);

    const run = await request(app)
      .post(`/api/cases/${created.body.id}/runs`)
      .send({ autonomyMode: 'EXCEPTION_ONLY' })
      .expect(201);
    // Medium-risk approval falls below the confidence threshold → exception → human.
    expect(run.body.run.status).toBe('AWAITING_HUMAN_REVIEW');
    expect(run.body.run.recommendation.decision).toBe('APPROVE');

    // Overriding without justification is refused.
    await request(app).post(`/api/runs/${run.body.run.id}/review`).send({ reviewer: 'Reviewer T', decision: 'REJECT' }).expect(400);

    const done = await request(app)
      .post(`/api/runs/${run.body.run.id}/review`)
      .send({ reviewer: 'Reviewer T', decision: 'APPROVE', comment: 'Cash-intensive trade expected for this occupation.' })
      .expect(200);
    expect(done.body.run.status).toBe('COMPLETED');
    expect(done.body.actions).toHaveLength(1);

    // A decided case cannot be actioned again.
    await request(app).post(`/api/cases/${created.body.id}/runs`).send({ autonomyMode: 'EXCEPTION_ONLY' }).expect(409);
  });

  it('rejects duplicate case references and unknown autonomy modes', async () => {
    const { app } = setup();
    const created = await request(app).post('/api/cases').send(sample('CASE-1001')).expect(201);
    await request(app).post('/api/cases').send(sample('CASE-1001')).expect(409);
    await request(app).post(`/api/cases/${created.body.id}/runs`).send({ autonomyMode: 'FULLY_AUTONOMOUS' }).expect(400);
  });
});

describe('Human review justification', () => {
  it('requires a justification to decide a referred case', async () => {
    const c = testContainer();
    const app = createApp(c);
    const created = await request(app).post('/api/cases').send(sample('CASE-1002')).expect(201);
    const run = await request(app).post(`/api/cases/${created.body.id}/runs`).send({ autonomyMode: 'EXCEPTION_ONLY' }).expect(201);
    expect(run.body.run.recommendation.decision).toBe('REFER');

    const res = await request(app).post(`/api/runs/${run.body.run.id}/review`).send({ reviewer: 'Reviewer T', decision: 'REJECT' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/referred case/);

    await request(app)
      .post(`/api/runs/${run.body.run.id}/review`)
      .send({ reviewer: 'Reviewer T', decision: 'REJECT', comment: 'Customer did not supply proof of address after two requests.' })
      .expect(200);
  });
});

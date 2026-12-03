import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import type { RunDetail, TraceEvent } from '../src/contracts/index.js';
import { sample, testContainer } from './helpers.js';

/** Parse an SSE body into its trace events (ignores comments and the final `end` event). */
function parseSse(body: string): TraceEvent[] {
  return body
    .split('\n\n')
    .filter((chunk) => chunk.includes('event: trace'))
    .map((chunk) => JSON.parse(chunk.split('\n').find((l) => l.startsWith('data: '))?.slice(6) ?? '{}') as TraceEvent);
}

const readStream = async (app: Express, runId: string, lastEventId?: number) => {
  const req = request(app).get(`/api/runs/${runId}/stream`).buffer(true).parse((res, cb) => {
    let data = '';
    res.setEncoding('utf8');
    res.on('data', (c: string) => (data += c));
    res.on('end', () => cb(null, data));
  });
  if (lastEventId !== undefined) void req.set('Last-Event-ID', String(lastEventId));
  const res = await req.expect(200).expect('content-type', /text\/event-stream/);
  return { raw: res.body as string, events: parseSse(res.body as string) };
};

/** Start a run (202), follow its SSE stream until it stops executing, then fetch the detail. */
async function runToCompletion(app: Express, caseId: string, body: object) {
  const started = await request(app).post(`/api/cases/${caseId}/runs`).send(body).expect(202);
  const runId = (started.body as { run: { id: string } }).run.id;
  const { events, raw } = await readStream(app, runId);
  const detail = (await request(app).get(`/api/runs/${runId}`).expect(200)).body as RunDetail;
  return { runId, events, raw, detail };
}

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

    const { runId, detail } = await runToCompletion(app, created.body.id, { autonomyMode: 'EXCEPTION_ONLY' });
    // Medium-risk approval falls below the confidence threshold → exception → human.
    expect(detail.run.status).toBe('AWAITING_HUMAN_REVIEW');
    expect(detail.run.recommendation?.decision).toBe('APPROVE');

    // Overriding without justification is refused.
    await request(app).post(`/api/runs/${runId}/review`).send({ reviewer: 'Reviewer T', decision: 'REJECT' }).expect(400);

    const done = await request(app)
      .post(`/api/runs/${runId}/review`)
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
    const { runId, detail } = await runToCompletion(app, created.body.id, { autonomyMode: 'EXCEPTION_ONLY' });
    expect(detail.run.recommendation?.decision).toBe('REFER');

    const res = await request(app).post(`/api/runs/${runId}/review`).send({ reviewer: 'Reviewer T', decision: 'REJECT' });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/referred case/);

    await request(app)
      .post(`/api/runs/${runId}/review`)
      .send({ reviewer: 'Reviewer T', decision: 'REJECT', comment: 'Customer did not supply proof of address after two requests.' })
      .expect(200);
  });
});

describe('Live run stream (SSE)', () => {
  it('returns 202 immediately and streams ordered orchestration events until the run stops', async () => {
    const c = testContainer();
    const app = createApp(c);
    const created = await request(app).post('/api/cases').send(sample('CASE-1001')).expect(201);

    const { events, raw, detail } = await runToCompletion(app, created.body.id, { autonomyMode: 'EXCEPTION_ONLY' });
    const seqs = events.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
    expect(new Set(seqs).size).toBe(seqs.length);
    expect(events[0]?.type).toBe('RUN_STARTED');
    expect(events.at(-1)?.type).toBe('RUN_COMPLETED');
    // Agents narrate their work as they go.
    const progressAgents = new Set(events.filter((e) => e.type === 'AGENT_PROGRESS').map((e) => e.agent));
    expect(progressAgents.size).toBe(4);
    expect(raw).toContain('event: end');
    // The stream carries exactly what was persisted.
    expect(events).toHaveLength(detail.trace.length);
  });

  it('resumes from Last-Event-ID without repeating events', async () => {
    const c = testContainer();
    const app = createApp(c);
    const created = await request(app).post('/api/cases').send(sample('CASE-1002')).expect(201);
    const { runId, events } = await runToCompletion(app, created.body.id, { autonomyMode: 'HUMAN_APPROVAL_REQUIRED' });

    const resumed = await readStream(app, runId, 10);
    expect(resumed.events[0]?.seq).toBe(11);
    expect(resumed.events).toHaveLength(events.length - 10);
  });

  it('rejects a second run while one is executing', async () => {
    const c = testContainer();
    const app = createApp(c);
    const created = await request(app).post('/api/cases').send(sample('CASE-1001')).expect(201);
    await request(app).post(`/api/cases/${created.body.id}/runs`).send({ autonomyMode: 'EXCEPTION_ONLY' }).expect(202);
    await request(app).post(`/api/cases/${created.body.id}/runs`).send({ autonomyMode: 'EXCEPTION_ONLY' }).expect(409);
  });
});

describe('Sample cases endpoint', () => {
  it('serves the validated synthetic samples', async () => {
    const app = createApp(testContainer());
    const res = await request(app).get('/api/samples').expect(200);
    expect(res.body).toHaveLength(6);
    expect((res.body as Array<{ synthetic: boolean }>).every((s) => s.synthetic)).toBe(true);
  });
});

import { Router } from 'express';
import type { Container } from '../container.js';
import type { TraceEvent } from '../contracts/index.js';
import { ACTIVE_RUN_STATES, HumanReviewRequestSchema, STREAM_END_EVENTS } from '../contracts/index.js';
import { notFound } from '../lib/errors.js';
import { getRunDetail } from '../orchestrator/runQueries.js';
import { parseBody } from './validate.js';

const HEARTBEAT_MS = 15_000;

export function runsRouter(c: Container): Router {
  const r = Router();

  r.get('/:id', (req, res) => {
    res.json(getRunDetail(c.repos, req.params.id));
  });

  /**
   * Server-Sent Events stream of a run's trace. Replays persisted events first (so late
   * subscribers and reconnects via Last-Event-ID miss nothing), then pushes live events
   * until the run stops executing. Events are de-duplicated by their sequence number.
   */
  r.get('/:id/stream', (req, res) => {
    const runId = req.params.id;
    if (!c.repos.runs.findById(runId)) throw notFound('Run');

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();

    let lastSeq = Number(req.header('last-event-id') ?? 0) || 0;
    let closed = false;

    const cleanup = () => {
      closed = true;
      unsubscribe();
      clearInterval(heartbeat);
    };
    const end = () => {
      if (closed) return;
      res.write('event: end\ndata: {}\n\n');
      cleanup();
      res.end();
    };
    const send = (e: TraceEvent) => {
      if (closed || e.seq <= lastSeq) return;
      lastSeq = e.seq;
      res.write(`id: ${e.seq}\nevent: trace\ndata: ${JSON.stringify(e)}\n\n`);
      if (STREAM_END_EVENTS.includes(e.type)) end();
    };

    // Subscribe before replaying; sequence numbers make the overlap harmless.
    const unsubscribe = c.events.subscribe(runId, send);
    const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    req.on('close', cleanup);

    for (const e of c.repos.runs.listTrace(runId)) send(e);
    const run = c.repos.runs.findById(runId);
    if (!run || !ACTIVE_RUN_STATES.includes(run.status)) end();
  });

  r.post('/:id/review', (req, res) => {
    const review = parseBody(HumanReviewRequestSchema, req.body);
    res.json(c.supervisor.recordHumanReview(req.params.id, review));
  });

  return r;
}

import { EventEmitter } from 'node:events';
import type { TraceEvent } from '../contracts/index.js';

type Listener = (event: TraceEvent) => void;

/**
 * In-process pub/sub for run trace events. The repository publishes every trace event
 * after it is durably written; the SSE route subscribes per run. The database stays the
 * source of truth — the bus only pushes notifications (subscribers replay from the DB).
 *
 * Production note: with more than one API instance this becomes Redis pub/sub or
 * Postgres LISTEN/NOTIFY behind the same interface.
 */
export class RunEventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publish(event: TraceEvent): void {
    this.emitter.emit(event.runId, event);
  }

  subscribe(runId: string, listener: Listener): () => void {
    this.emitter.on(runId, listener);
    return () => this.emitter.off(runId, listener);
  }
}

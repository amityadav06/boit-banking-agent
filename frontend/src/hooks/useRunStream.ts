import { useEffect, useRef, useState } from 'react';
import { streamUrl } from '../api/client';
import type { TraceEvent } from '../types';

/** Events received so far and whether the stream is currently connected. */
export interface RunStreamState {
  events: TraceEvent[];
  connected: boolean;
}

/**
 * Subscribes to a run's Server-Sent Events while `enabled`. The server replays persisted
 * events first, so the hook always holds the complete trace; EventSource reconnects
 * automatically with Last-Event-ID, and events are de-duplicated by sequence number.
 */
export function useRunStream(
  runId: string | null,
  enabled: boolean,
  handlers: { onEvent?: (e: TraceEvent) => void; onEnd?: () => void },
): RunStreamState {
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    setEvents([]);
    if (!runId || !enabled) return;

    const source = new EventSource(streamUrl(runId));
    let lastSeq = 0;
    source.onopen = () => setConnected(true);
    source.addEventListener('trace', (msg) => {
      const event = JSON.parse((msg as MessageEvent<string>).data) as TraceEvent;
      if (event.seq <= lastSeq) return;
      lastSeq = event.seq;
      setEvents((prev) => [...prev, event]);
      handlersRef.current.onEvent?.(event);
    });
    source.addEventListener('end', () => {
      source.close();
      setConnected(false);
      handlersRef.current.onEnd?.();
    });
    source.onerror = () => setConnected(false); // EventSource retries on its own

    return () => {
      source.close();
      setConnected(false);
    };
  }, [runId, enabled]);

  return { events, connected };
}

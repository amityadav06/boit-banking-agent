import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { deriveProgress, isRunActive } from '../lib/runProgress';
import type { AutonomyMode, FaultPlan, HumanDecision, TraceEvent } from '../types';
import { useAsync } from './useAsync';
import { useRunStream } from './useRunStream';

/** Events after which newly finished agent output is available to show. */
const REFRESH_ON: ReadonlySet<TraceEvent['type']> = new Set(['AGENT_SUCCEEDED', 'AGENT_FALLBACK', 'POLICY_EVALUATED']);

/**
 * All state for one case's detail view: the case, its run history, the selected run and —
 * while that run is executing — its live event stream.
 */
export function useCaseReview(caseId: string, onChanged: () => void) {
  const kase = useAsync(() => api.getCase(caseId), [caseId]);
  const runs = useAsync(() => api.listRuns(caseId), [caseId]);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<Error | null>(null);

  // Default to the most recent run whenever the run list changes.
  useEffect(() => {
    setSelectedRunId(runs.data?.[0]?.id ?? null);
  }, [runs.data]);

  useEffect(() => setActionError(null), [caseId]);

  const runDetail = useAsync(() => api.getRun(selectedRunId ?? ''), [selectedRunId], selectedRunId !== null);
  const live = runDetail.data !== null && runDetail.data.run.id === selectedRunId && isRunActive(runDetail.data.run.status);

  const refreshAfterRun = useCallback(async () => {
    await Promise.all([runDetail.reload(), kase.reload(), runs.reload()]);
    onChanged();
  }, [runDetail, kase, runs, onChanged]);

  const stream = useRunStream(selectedRunId, live, {
    // Pull the structured agent output as soon as each agent finishes → findings fill in progressively.
    onEvent: (e) => {
      if (REFRESH_ON.has(e.type)) void runDetail.reload();
    },
    onEnd: () => void refreshAfterRun(),
  });

  // While live, the streamed events are the freshest view of the trace.
  const trace = live && stream.events.length > 0 ? stream.events : (runDetail.data?.trace ?? []);
  const progress = useMemo(() => deriveProgress(trace, runDetail.data?.run.status ?? null), [trace, runDetail.data?.run.status]);

  const startRun = async (mode: AutonomyMode, faults: FaultPlan[]) => {
    setBusy(true);
    setActionError(null);
    try {
      const { run } = await api.startRun(caseId, mode, faults);
      setSelectedRunId(run.id);
      await Promise.all([runs.reload(), kase.reload()]);
      onChanged();
    } catch (e) {
      setActionError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async (runId: string, review: { reviewer: string; decision: HumanDecision; comment: string }) => {
    setBusy(true);
    setActionError(null);
    try {
      runDetail.setData(await api.submitReview(runId, review));
      await Promise.all([kase.reload(), runs.reload()]);
      onChanged();
    } catch (e) {
      setActionError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  };

  return {
    kase,
    runs,
    runDetail,
    selectedRunId,
    setSelectedRunId,
    busy: busy || live,
    live,
    trace,
    progress,
    streamConnected: stream.connected,
    actionError,
    startRun,
    submitReview,
  };
}

import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { AutonomyMode, FaultPlan, HumanDecision, RunDetail } from '../types';
import { useAsync } from './useAsync';

/** All state for one case's detail view: the case, its run history and the selected run. */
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

  const refreshAll = useCallback(
    async (detail: RunDetail) => {
      runDetail.setData(detail);
      await Promise.all([kase.reload(), runs.reload()]);
      onChanged();
    },
    [kase, runs, runDetail, onChanged],
  );

  const guarded = useCallback(async (op: () => Promise<RunDetail>) => {
    setBusy(true);
    setActionError(null);
    try {
      await refreshAll(await op());
    } catch (e) {
      setActionError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setBusy(false);
    }
  }, [refreshAll]);

  const startRun = (mode: AutonomyMode, faults: FaultPlan[]) => guarded(() => api.startRun(caseId, mode, faults));

  const submitReview = (runId: string, review: { reviewer: string; decision: HumanDecision; comment: string }) =>
    guarded(() => api.submitReview(runId, review));

  return {
    kase,
    runs,
    runDetail,
    selectedRunId,
    setSelectedRunId,
    busy,
    actionError,
    startRun,
    submitReview,
  };
}

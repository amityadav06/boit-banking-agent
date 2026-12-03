import { useEffect, useState } from 'react';
import { api } from './api/client';
import { CaseList } from './components/cases/CaseList';
import { NewCaseDialog } from './components/cases/NewCaseDialog';
import { EmptyState, ErrorNotice } from './components/common/Feedback';
import { CaseDetail } from './components/detail/CaseDetail';
import { AppHeader } from './components/layout/AppHeader';
import { useAsync } from './hooks/useAsync';

/** Application shell: header, case list on the left, selected case on the right, and the New case dialog. */
export function App() {
  const cases = useAsync(() => api.listCases(), []);
  const meta = useAsync(() => api.agentsMeta(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    document.title = 'Onboarding Case Reviewer';
  }, []);

  // Select the first case once loaded, or if the selection disappeared (e.g. after reset).
  useEffect(() => {
    const list = cases.data;
    if (list && list.length > 0 && !list.some((c) => c.id === selectedId)) setSelectedId(list[0]?.id ?? null);
  }, [cases.data, selectedId]);

  const reset = async () => {
    if (!window.confirm('Reset all cases, runs and audit history to the synthetic sample data?')) return;
    await api.resetDemo();
    setSelectedId(null);
    setResetKey((k) => k + 1);
    await cases.reload();
  };

  return (
    <div className="app">
      <AppHeader meta={meta.data} />
      <div className="app-body">
        <CaseList
          cases={cases.data}
          loading={cases.loading}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onNewCase={() => setDialogOpen(true)}
          onReset={() => void reset()}
        />
        <main className="main">
          {cases.error && <ErrorNotice error={cases.error} />}
          {selectedId ? (
            <CaseDetail key={`${selectedId}-${resetKey}`} caseId={selectedId} agents={meta.data?.agents ?? []} onChanged={() => void cases.reload()} />
          ) : (
            !cases.loading && <EmptyState title="No case selected">Select a case on the left or create a new one.</EmptyState>
          )}
        </main>
      </div>
      <NewCaseDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreated={(c) => {
          setDialogOpen(false);
          void cases.reload().then(() => setSelectedId(c.id));
        }}
      />
    </div>
  );
}

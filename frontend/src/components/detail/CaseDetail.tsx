import { useEffect, useState } from 'react';
import { useCaseReview } from '../../hooks/useCaseReview';
import type { AgentDescriptor, AutonomyMode } from '../../types';
import { CASE_STATUS_LABEL, RUN_STATUS_LABEL, caseStatusTone, formatDateTime } from '../../lib/format';
import { Badge } from '../common/Badge';
import { Select } from '../common/Select';
import { EmptyState, ErrorNotice, Spinner } from '../common/Feedback';
import { TabPanel, Tabs } from '../common/Tabs';
import { AgentFindings } from '../findings/AgentFindings';
import { AuditLog } from '../review/AuditLog';
import { HumanReviewPanel } from '../review/HumanReviewPanel';
import { AgentPipeline } from '../trace/AgentPipeline';
import { ExecutionTimeline } from '../trace/ExecutionTimeline';
import { CaseProfile } from './CaseProfile';
import { OutcomeBanner } from './OutcomeBanner';
import { RunControls } from './RunControls';

type TabKey = 'findings' | 'trace' | 'case' | 'audit';

/**
 * Right-hand view of one case: outcome banner (mode and recommendation always on top), run
 * controls, live agent pipeline, review panel, and tabs for findings, trace, case data and audit.
 */
export function CaseDetail({ caseId, agents, onChanged }: { caseId: string; agents: AgentDescriptor[]; onChanged: () => void }) {
  const r = useCaseReview(caseId, onChanged);
  const [mode, setMode] = useState<AutonomyMode>('HUMAN_APPROVAL_REQUIRED');
  const [tab, setTab] = useState<TabKey>('findings');
  const kase = r.kase.data;
  const detail = r.runDetail.data;
  const runs = r.runs.data ?? [];

  useEffect(() => setTab(detail ? 'findings' : 'case'), [caseId, detail === null]); // eslint-disable-line react-hooks/exhaustive-deps
  // While agents work, show the live agent cards; they fill in as each agent reports back.
  useEffect(() => {
    if (r.live) setTab('findings');
  }, [r.live]);

  if (r.kase.error) return <ErrorNotice error={r.kase.error} />;
  if (!kase) return <Spinner />;

  const final = kase.status === 'APPROVED' || kase.status === 'REJECTED';
  const disabledReason = final ? `Case already ${kase.status.toLowerCase()} — decisions are final.` : null;

  return (
    <div className="detail">
      <header className="detail__header">
        <div>
          <div className="detail__title">
            <h2>{kase.reference}</h2>
            <Badge tone={caseStatusTone(kase.status)}>{CASE_STATUS_LABEL[kase.status]}</Badge>
          </div>
          <p className="muted">
            {kase.customer.fullName} · {kase.customer.customerType.replace('_', ' ').toLowerCase()} ·{' '}
            {kase.customer.productRequested.replace(/_/g, ' ').toLowerCase()}
          </p>
        </div>
        {runs.length > 0 && (
          <div className="field field--inline">
            <span className="label" aria-hidden>
              Run
            </span>
            <Select
              size="sm"
              ariaLabel="Run"
              value={r.selectedRunId ?? ''}
              onChange={r.setSelectedRunId}
              options={runs.map((run, i) => ({
                value: run.id,
                label: `#${runs.length - i} · ${formatDateTime(run.startedAt)} · ${RUN_STATUS_LABEL[run.status]}`,
              }))}
            />
          </div>
        )}
      </header>

      <OutcomeBanner detail={detail} mode={mode} live={r.live} latestMessage={r.progress.latestMessage} />

      <RunControls mode={mode} onModeChange={setMode} disabledReason={disabledReason} busy={r.busy} onRun={(f) => void r.startRun(mode, f)} />

      {r.actionError && <ErrorNotice error={r.actionError} />}

      {detail && <AgentPipeline progress={r.progress} live={r.live} />}

      {detail?.run.status === 'AWAITING_HUMAN_REVIEW' && !r.live && (
        <HumanReviewPanel key={detail.run.id} detail={detail} busy={r.busy} onSubmit={(rev) => void r.submitReview(detail.run.id, rev)} />
      )}

      <Tabs<TabKey>
        active={tab}
        onChange={setTab}
        tabs={[
          { key: 'findings', label: 'Agent findings' },
          { key: 'trace', label: r.live ? 'Execution trace · live' : 'Execution trace', ...(detail ? { count: r.trace.length } : {}) },
          { key: 'case', label: 'Case data' },
          { key: 'audit', label: 'Audit log', ...(detail ? { count: detail.audit.length } : {}) },
        ]}
      />

      <TabPanel>
        {tab === 'case' && <CaseProfile kase={kase} />}
        {tab !== 'case' && !detail && (
          r.runDetail.loading ? <Spinner /> : <EmptyState title="No review yet">Choose an autonomy mode and run the agent review.</EmptyState>
        )}
        {tab === 'findings' && detail && <AgentFindings detail={detail} agents={agents} progress={r.progress} live={r.live} />}
        {tab === 'trace' && detail && <ExecutionTimeline trace={r.trace} live={r.live} />}
        {tab === 'audit' && detail && <AuditLog detail={detail} />}
      </TabPanel>
    </div>
  );
}

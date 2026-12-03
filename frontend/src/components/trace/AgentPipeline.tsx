import type { AgentName } from '../../types';
import { AGENT_LABEL } from '../../lib/format';
import type { Tone } from '../../lib/format';
import type { NodeState, RunProgress } from '../../lib/runProgress';
import { SPECIALISTS } from '../../lib/runProgress';

const STATE_VIEW: Record<NodeState, { label: string; tone: Tone }> = {
  idle: { label: 'Waiting', tone: 'neutral' },
  queued: { label: 'Queued', tone: 'accent' },
  running: { label: 'Working', tone: 'accent' },
  retrying: { label: 'Retrying', tone: 'warning' },
  done: { label: 'Done', tone: 'success' },
  retried: { label: 'Done after retry', tone: 'warning' },
  failed: { label: 'Failed · fallback', tone: 'danger' },
};

const INITIALS: Record<AgentName, string> = {
  DOCUMENT_COMPLETENESS: 'DC',
  IDENTITY_CONSISTENCY: 'IC',
  RISK_INDICATOR: 'RI',
  RECOMMENDATION: 'RE',
};

interface NodeProps {
  title: string;
  subtitle: string;
  initials: string;
  state: NodeState;
  detail: string | null;
  attempt?: number;
}

function PipelineNode({ title, subtitle, initials, state, detail, attempt }: NodeProps) {
  const view = STATE_VIEW[state];
  const working = state === 'running' || state === 'retrying';
  return (
    <div className={`pnode pnode--${view.tone} ${working ? 'is-working' : ''} ${state === 'idle' ? 'is-idle' : ''}`}>
      <div className="pnode__head">
        <span className="pnode__avatar" aria-hidden>
          {working ? <span className="pnode__spinner" /> : initials}
        </span>
        <div className="pnode__titles">
          <strong>{title}</strong>
          <span className="muted small">{subtitle}</span>
        </div>
        <span className={`badge badge--${view.tone}`}>
          {view.label}
          {attempt && attempt > 1 && (state === 'running' || state === 'retrying') ? ` · ${attempt}` : ''}
        </span>
      </div>
      {detail && (
        <p className={`pnode__step ${working ? 'is-live' : ''}`} title={detail}>
          {detail}
        </p>
      )}
    </div>
  );
}

const Connector = ({ active }: { active: boolean }) => <div className={`pconn ${active ? 'is-active' : ''}`} aria-hidden />;

/**
 * Visual map of the multi-agent workflow: supervisor → parallel specialists →
 * recommendation → autonomy policy → outcome, with each node's live state.
 */
export function AgentPipeline({ progress, live }: { progress: RunProgress; live: boolean }) {
  const { agents, supervisor, policy, outcome } = progress;
  const specialistsActive = SPECIALISTS.some((a) => ['queued', 'running', 'retrying'].includes(agents[a].state));
  const recActive = ['queued', 'running', 'retrying'].includes(agents.RECOMMENDATION.state);

  return (
    <section className="pipeline" aria-label="Agent workflow" aria-live="polite">
      <header className="pipeline__header">
        <h3>Agent workflow</h3>
        {live ? (
          <span className="live-pill">
            <span className="live-pill__dot" /> Live
          </span>
        ) : (
          <span className="muted small">Replay of the last run</span>
        )}
      </header>
      <div className="pipeline__flow">
        <div className="pipeline__col">
          <PipelineNode title="Supervisor" subtitle="Orchestrator" initials="SV" state={supervisor.state} detail={supervisor.detail} />
        </div>
        <Connector active={specialistsActive} />
        <div className="pipeline__col pipeline__col--stack">
          <span className="pipeline__label">Parallel specialists</span>
          {SPECIALISTS.map((a) => (
            <PipelineNode
              key={a}
              title={AGENT_LABEL[a]}
              subtitle="Specialist agent"
              initials={INITIALS[a]}
              state={agents[a].state}
              detail={agents[a].lastStep}
              attempt={agents[a].attempt}
            />
          ))}
        </div>
        <Connector active={recActive} />
        <div className="pipeline__col">
          <PipelineNode
            title={AGENT_LABEL.RECOMMENDATION}
            subtitle="Consolidating agent"
            initials={INITIALS.RECOMMENDATION}
            state={agents.RECOMMENDATION.state}
            detail={agents.RECOMMENDATION.lastStep}
            attempt={agents.RECOMMENDATION.attempt}
          />
        </div>
        <Connector active={policy.state === 'running'} />
        <div className="pipeline__col pipeline__col--stack">
          <PipelineNode title="Autonomy policy" subtitle="Guardrails, not AI" initials="AP" state={policy.state} detail={policy.detail} />
          <PipelineNode
            title="Outcome"
            subtitle="Action executor / human"
            initials="OC"
            state={outcome.state}
            detail={outcome.detail}
          />
        </div>
      </div>
    </section>
  );
}

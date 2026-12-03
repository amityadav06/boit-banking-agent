import type { AgentDescriptor, AgentName, RunDetail } from '../../types';
import { AGENT_LABEL, DECISION_LABEL, decisionTone, humanize, percent, ruleLabel } from '../../lib/format';
import type { RunProgress } from '../../lib/runProgress';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/Feedback';
import { AgentCard } from './AgentCard';

/** Shown in place of an agent's card until its structured output arrives. */
function PendingAgentCard({ name, goal, progress }: { name: AgentName; goal: string | undefined; progress: RunProgress }) {
  const s = progress.agents[name];
  const working = s.state === 'running' || s.state === 'retrying' || s.state === 'queued';
  return (
    <article className="agent-card agent-card--pending" aria-busy={working}>
      <header className="agent-card__header">
        <div>
          <h4>{AGENT_LABEL[name]} agent</h4>
          {goal && <p className="muted small">{goal}</p>}
        </div>
        <Badge tone={s.state === 'retrying' ? 'warning' : working ? 'accent' : 'neutral'}>
          {s.state === 'idle' ? 'Waiting for hand-off' : s.state === 'retrying' ? 'Retrying…' : 'Analysing…'}
        </Badge>
      </header>
      <p className="agent-card__live">{s.lastStep ?? (name === 'RECOMMENDATION' ? 'Waits for all three specialists' : 'Queued by supervisor')}</p>
      <div className="skeleton" />
      <div className="skeleton skeleton--short" />
    </article>
  );
}

/** Findings tab: one card per agent, filled in progressively as each agent finishes. */
export function AgentFindings({ detail, agents, progress, live }: { detail: RunDetail; agents: AgentDescriptor[]; progress: RunProgress; live: boolean }) {
  const goal = (name: AgentDescriptor['name']) => agents.find((a) => a.name === name)?.goal;
  const { DOCUMENT_COMPLETENESS: docs, IDENTITY_CONSISTENCY: id, RISK_INDICATOR: risk, RECOMMENDATION: rec } = detail.agentResults;

  if (!live && !docs && !id && !risk && !rec) return <EmptyState title="No agent output for this run" />;
  const pending = (name: AgentName) => live && <PendingAgentCard name={name} goal={goal(name)} progress={progress} />;

  return (
    <div className="findings-layout">
      {!rec && pending('RECOMMENDATION')}
      {rec && (
        <AgentCard
          result={rec}
          goal={goal('RECOMMENDATION')}
          showFindings={false}
          headline={
            <>
              <Badge tone={decisionTone(rec.output.decision)}>{DECISION_LABEL[rec.output.decision]}</Badge>
              <span className="muted">confidence {percent(rec.output.confidence)}</span>
            </>
          }
        >
          <table className="table table--compact">
            <thead>
              <tr>
                <th>Rule applied</th>
                <th>Points to</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {rec.output.basis.map((b) => (
                <tr key={`${b.rule}-${b.detail}`}>
                  <td>
                    <div className="strong">{ruleLabel(b.rule)}</div>
                    <div className="mono small muted">{b.rule.split('_')[0]}</div>
                  </td>
                  <td>
                    <Badge tone={decisionTone(b.outcome)}>{DECISION_LABEL[b.outcome]}</Badge>
                  </td>
                  <td>{b.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </AgentCard>
      )}

      <div className="agent-grid">
        {!docs && pending('DOCUMENT_COMPLETENESS')}
        {docs && (
          <AgentCard
            result={docs}
            goal={goal('DOCUMENT_COMPLETENESS')}
            headline={
              <>
                <Badge tone={docs.output.status === 'COMPLETE' ? 'success' : 'warning'}>{humanize(docs.output.status)}</Badge>
                <span className="muted">{percent(docs.output.completenessScore)} of requirements met</span>
              </>
            }
          >
            {docs.output.requirements.length > 0 && (
              <ul className="checklist">
                {docs.output.requirements.map((r) => (
                  <li key={r.requirement} className={r.satisfied ? 'is-pass' : 'is-fail'}>
                    {r.requirement}
                    {r.satisfiedBy && <span className="muted small"> · {r.satisfiedBy}</span>}
                  </li>
                ))}
              </ul>
            )}
          </AgentCard>
        )}

        {!id && pending('IDENTITY_CONSISTENCY')}
        {id && (
          <AgentCard
            result={id}
            goal={goal('IDENTITY_CONSISTENCY')}
            headline={
              <>
                <Badge tone={id.output.status === 'CONSISTENT' ? 'success' : id.output.status === 'INCONSISTENT' ? 'danger' : 'warning'}>
                  {humanize(id.output.status)}
                </Badge>
                <span className="muted">{percent(id.output.matchScore)} checks passed</span>
              </>
            }
          >
            {id.output.checks.length > 0 && (
              <ul className="checklist">
                {id.output.checks.map((c) => (
                  <li key={c.name} className={c.passed ? 'is-pass' : 'is-fail'}>
                    {c.detail}
                    {c.critical && !c.passed && <span className="text-danger small"> · critical</span>}
                  </li>
                ))}
              </ul>
            )}
          </AgentCard>
        )}

        {!risk && pending('RISK_INDICATOR')}
        {risk && (
          <AgentCard
            result={risk}
            goal={goal('RISK_INDICATOR')}
            headline={
              <>
                <Badge tone={risk.output.riskLevel === 'LOW' ? 'success' : risk.output.riskLevel === 'MEDIUM' ? 'warning' : 'danger'}>
                  {humanize(risk.output.riskLevel)} risk
                </Badge>
                <span className="muted">score {risk.output.riskScore}/100</span>
              </>
            }
          >
            <div className="meter" aria-label={`Risk score ${risk.output.riskScore} of 100`}>
              <div className="meter__fill" style={{ width: `${risk.output.riskScore}%` }} />
            </div>
          </AgentCard>
        )}
      </div>
    </div>
  );
}

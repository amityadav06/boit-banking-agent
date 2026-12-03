import type { ReactNode } from 'react';
import type { AgentExecutionResult, Finding } from '../../types';
import { agentStatusView } from '../../lib/agentStatus';
import { AGENT_LABEL } from '../../lib/format';
import { Badge } from '../common/Badge';
import { RichText } from '../common/RichText';

const SEVERITY_TONE: Record<Finding['severity'], 'neutral' | 'accent' | 'warning' | 'danger'> = {
  INFO: 'neutral',
  LOW: 'accent',
  MEDIUM: 'warning',
  HIGH: 'danger',
  CRITICAL: 'danger',
};

interface Props {
  result: AgentExecutionResult;
  goal: string | undefined;
  headline: ReactNode;
  children?: ReactNode;
  /** Hide the findings list when the card already presents the same points (e.g. a rule table). */
  showFindings?: boolean;
}

/** One agent's result: status badge (done / retried / fallback), goal, explanation and findings. */
export function AgentCard({ result, goal, headline, children, showFindings = true }: Props) {
  const status = agentStatusView(result);
  const { findings, explanation } = result.output;
  return (
    <article className={`agent-card ${result.degraded ? 'agent-card--degraded' : ''}`}>
      <header className="agent-card__header">
        <div>
          <h4>{AGENT_LABEL[result.agent]} agent</h4>
          {goal && <p className="muted small">{goal}</p>}
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </header>
      <div className="agent-card__headline">{headline}</div>
      <RichText text={explanation} className="agent-card__explanation" />
      {children}
      {showFindings && findings.length > 0 && (
        <ul className="findings">
          {findings.map((f, i) => (
            <li key={`${f.code}-${i}`}>
              <Badge tone={SEVERITY_TONE[f.severity]}>{f.severity}</Badge>
              <span>{f.message}</span>
            </li>
          ))}
        </ul>
      )}
      {result.errors.length > 0 && (
        <details className="agent-card__errors">
          <summary className="small">{result.errors.length} error(s) during execution</summary>
          <ul className="small mono">
            {result.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

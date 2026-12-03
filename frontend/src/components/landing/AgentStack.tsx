import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../../hooks/useInView';
import { AgentGlyph } from './AgentGlyph';
import type { AgentKey } from './AgentGlyph';
import { DecisionVisual, DocumentVisual, IdentityVisual, RiskVisual } from './AgentVisuals';

interface AgentStory {
  key: AgentKey;
  name: string;
  role: string;
  goal: string;
  checks: string[];
  output: string;
  failsSafe: string;
  visual: ReactNode;
}

/** Content mirrors the real agents in `backend/src/agents` (goals, rules and fallbacks). */
const AGENTS: AgentStory[] = [
  {
    key: 'docs',
    name: 'Document Completeness',
    role: 'Specialist · runs in parallel',
    goal: 'Works out which documents this applicant must provide, then checks each requirement is met by a valid, current, verified document.',
    checks: ['Requirements by customer type and product', 'Verified, unexpired photo ID', 'Dated documents at most 90 days old', 'Source of funds above £10k monthly turnover'],
    output: 'COMPLETE / INCOMPLETE · checklist · score',
    failsSafe: 'INCOMPLETE',
    visual: <DocumentVisual />,
  },
  {
    key: 'identity',
    name: 'Identity Consistency',
    role: 'Specialist · runs in parallel',
    goal: 'Checks that the declared name, date of birth, ID number and address agree with the identity evidence.',
    checks: ['Fuzzy name match (typos are minor, not fatal)', 'Date of birth and ID number match', 'ID in date, applicant aged 18+', 'Postcode matches proof of address'],
    output: 'CONSISTENT / MINOR_DISCREPANCIES / INCONSISTENT',
    failsSafe: 'INCONSISTENT',
    visual: <IdentityVisual />,
  },
  {
    key: 'risk',
    name: 'Risk Indicator',
    role: 'Specialist · runs in parallel',
    goal: 'Scores financial-crime risk from screening results and profile indicators on a 0–100 scale.',
    checks: ['Sanctions, PEP and adverse media', 'Country risk and cash intensity', 'Turnover against declared income', 'Opaque ownership and new companies'],
    output: 'LOW / MEDIUM / HIGH / PROHIBITED · weighted factors',
    failsSafe: 'HIGH risk',
    visual: <RiskVisual />,
  },
  {
    key: 'decision',
    name: 'Recommendation',
    role: 'Synthesiser · runs after the specialists',
    goal: 'Combines the three typed results into Approve, Reject or Refer, with confidence and the exact rules that produced it.',
    checks: ['Confirmed sanctions match is a hard stop', 'Any degraded agent means refer', 'Missing documents or identity issues mean refer', 'Precedence: Reject › Refer › Approve'],
    output: 'APPROVE / REJECT / REFER · confidence · rule basis',
    failsSafe: 'REFER',
    visual: <DecisionVisual />,
  },
];

/** Distance between stacked card tops, so earlier cards peek out above the current one. */
const STACK_OFFSET = 26;

/**
 * Agent cards that stick and stack as the page scrolls. While a card is being covered by the
 * next one it scales down and dims slightly, which gives the stack depth. The effect is driven
 * by one rAF-throttled scroll handler writing a CSS variable (no React re-renders).
 */
export function AgentStack() {
  const listRef = useRef<HTMLOListElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const list = listRef.current;
    if (!list || reduced) return;
    const cards = Array.from(list.querySelectorAll<HTMLElement>('.lp-agent'));
    let frame = 0;

    const update = () => {
      frame = 0;
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (!next) return card.style.setProperty('--covered', '0');
        const stickyTop = parseFloat(getComputedStyle(next).top) || 0;
        const distance = next.getBoundingClientRect().top - stickyTop;
        const covered = Math.min(1, Math.max(0, 1 - distance / card.offsetHeight));
        card.style.setProperty('--covered', covered.toFixed(3));
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return (
    <ol className="lp-agent-stack" ref={listRef}>
      {AGENTS.map((a, i) => (
        <li key={a.key} className={`lp-agent lp-agent--${a.key}`} style={{ '--i': i, '--stack-offset': `${STACK_OFFSET}px` } as CSSProperties}>
          <div className="lp-agent__body">
            <div className="lp-agent__head">
              <AgentGlyph agent={a.key} />
              <div>
                <span className="lp-agent__index">0{i + 1}</span>
                <h3>{a.name}</h3>
                <span className="lp-agent__role">{a.role}</span>
              </div>
            </div>
            <p className="lp-agent__goal">{a.goal}</p>
            <ul className="lp-agent__checks">
              {a.checks.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <dl className="lp-agent__meta">
              <div>
                <dt>Typed output</dt>
                <dd className="mono">{a.output}</dd>
              </div>
              <div>
                <dt>If it fails</dt>
                <dd>
                  <span className="fails-safe">Falls back to {a.failsSafe}</span>
                </dd>
              </div>
            </dl>
          </div>
          <div className="lp-agent__visual">{a.visual}</div>
        </li>
      ))}
    </ol>
  );
}

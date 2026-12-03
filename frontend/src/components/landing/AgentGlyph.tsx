/** Icon tile for each agent, used on the landing page cards. */

export type AgentKey = 'docs' | 'identity' | 'risk' | 'decision';

const PATHS: Record<AgentKey, string> = {
  docs: 'M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4M9 12l2 2 4-4M9 17h6',
  identity: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM9.5 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.5 16c.6-1.8 1.7-2.7 3-2.7s2.4.9 3 2.7M14 9h3M14 12h3',
  risk: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM12 8v5M12 16.5v.01',
  decision: 'M12 3v4M12 17v4M5 12H3M21 12h-2M7.8 7.8 6.3 6.3M17.7 17.7l-1.5-1.5M7.8 16.2l-1.5 1.5M17.7 6.3l-1.5 1.5M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
};

export function AgentGlyph({ agent }: { agent: AgentKey }) {
  return (
    <span className={`agent-glyph agent-glyph--${agent}`} aria-hidden>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[agent]} />
      </svg>
    </span>
  );
}

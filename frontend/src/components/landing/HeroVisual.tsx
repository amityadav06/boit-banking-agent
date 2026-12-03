import type { ReactNode } from 'react';
import { usePrefersReducedMotion } from '../../hooks/useInView';

/**
 * Animated diagram of one review, drawn in SVG so it is crisp at any size and needs no assets.
 * One 7-second loop shows the real topology: the case goes to the Supervisor, the three
 * specialists work in parallel (Identity needs a retry), the Recommendation agent combines
 * their outputs, and the autonomy policy decides who acts.
 *
 * Timing is expressed as fractions of the loop. With reduced motion only the final state is drawn.
 */
const LOOP = '7s';

/** Loop phases (fractions of LOOP). */
const T = {
  intake: [0.02, 0.1],
  handoff: [0.12, 0.26],
  analyse: [0.26, 0.56],
  combine: [0.58, 0.7],
  recommend: [0.7, 0.78],
  policy: [0.8, 0.88],
} as const;

const PATHS = {
  intake: 'M280 66 L280 110',
  toDocs: 'M280 166 C280 204 95 198 95 234',
  toId: 'M280 166 L280 234',
  toRisk: 'M280 166 C280 204 465 198 465 234',
  fromDocs: 'M95 302 C95 340 280 312 280 350',
  fromId: 'M280 302 L280 350',
  fromRisk: 'M465 302 C465 340 280 312 280 350',
  toPolicy: 'M280 408 L280 440',
};

function useMotion() {
  return !usePrefersReducedMotion();
}

/** Shown only between `from` and `to` (loop fractions). Static mode shows final-state content only. */
function Phase({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const animate = useMotion();
  if (!animate) return to >= 1 ? <g>{children}</g> : null;
  const values = from <= 0 ? '1;0;0' : to >= 1 ? '0;1;1' : '0;1;0';
  const keyTimes = from <= 0 ? `0;${to};1` : to >= 1 ? `0;${from};1` : `0;${from};${to}`;
  return (
    <g opacity={from <= 0 ? 1 : 0}>
      <animate attributeName="opacity" values={values} keyTimes={keyTimes} calcMode="discrete" dur={LOOP} repeatCount="indefinite" />
      {children}
    </g>
  );
}

/** A data packet travelling along a path during [from, to]. */
function Packet({ path, span, tone = 'accent' }: { path: string; span: readonly [number, number]; tone?: 'accent' | 'warning' }) {
  const animate = useMotion();
  if (!animate) return null;
  const [a, b] = span;
  return (
    <g>
      <circle r="5" className={`hv-packet hv-packet--${tone}`} opacity="0">
        <animate attributeName="opacity" values="0;1;0" keyTimes={`0;${a};${b}`} calcMode="discrete" dur={LOOP} repeatCount="indefinite" />
        <animateMotion path={path} keyPoints="0;0;1;1" keyTimes={`0;${a};${b};1`} calcMode="linear" dur={LOOP} repeatCount="indefinite" />
      </circle>
      <circle r="11" className={`hv-packet-glow hv-packet--${tone}`} opacity="0">
        <animate attributeName="opacity" values="0;0.25;0" keyTimes={`0;${a};${b}`} calcMode="discrete" dur={LOOP} repeatCount="indefinite" />
        <animateMotion path={path} keyPoints="0;0;1;1" keyTimes={`0;${a};${b};1`} calcMode="linear" dur={LOOP} repeatCount="indefinite" />
      </circle>
    </g>
  );
}

/** Spinner shown while an agent is working. */
function Working({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="7" className="hv-spin-track" />
      <circle r="7" className="hv-spin" strokeDasharray="12 40">
        <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="0.9s" repeatCount="indefinite" />
      </circle>
    </g>
  );
}

function Tick({ x, y, tone = 'success' }: { x: number; y: number; tone?: 'success' | 'warning' }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="8" className={`hv-tick-bg hv-tick-bg--${tone}`} />
      <path d="M-3.5 0.2l2.4 2.4 4.6-5" className={`hv-tick hv-tick--${tone}`} />
    </g>
  );
}

interface SpecialistProps {
  x: number;
  title: string;
  subtitle: string;
  /** Status line once finished. */
  done: string;
  tone?: 'success' | 'warning';
  /** Identity fails its first attempt in the demo, to show the retry path. */
  retry?: boolean;
}

function Specialist({ x, title, subtitle, done, tone = 'success', retry = false }: SpecialistProps) {
  const left = x - 80;
  const [start, end] = T.analyse;
  const retryAt = start + (end - start) * 0.45;
  return (
    <g>
      <rect x={left} y="234" width="160" height="68" rx="14" className="hv-node" />
      <Phase from={start} to={end}>
        <rect x={left} y="234" width="160" height="68" rx="14" className={`hv-node-active ${retry ? 'hv-node-active--retry' : ''}`} />
      </Phase>
      <text x={left + 16} y="258" className="hv-title">
        {title}
      </text>
      <text x={left + 16} y="274" className="hv-sub">
        {subtitle}
      </text>
      <Phase from={0} to={start}>
        <text x={left + 16} y="292" className="hv-status">
          waiting
        </text>
      </Phase>
      {retry ? (
        <>
          <Phase from={start} to={retryAt}>
            <text x={left + 16} y="292" className="hv-status hv-status--accent">
              analysing…
            </text>
          </Phase>
          <Phase from={retryAt} to={end}>
            <text x={left + 16} y="292" className="hv-status hv-status--warning">
              ↻ retrying · attempt 2
            </text>
          </Phase>
        </>
      ) : (
        <Phase from={start} to={end}>
          <text x={left + 16} y="292" className="hv-status hv-status--accent">
            analysing…
          </text>
        </Phase>
      )}
      <Phase from={end} to={1}>
        <text x={left + 16} y="292" className={`hv-status hv-status--${tone}`}>
          {done}
        </text>
      </Phase>
      <Phase from={start} to={end}>
        <Working x={left + 140} y={254} />
      </Phase>
      <Phase from={end} to={1}>
        <Tick x={left + 140} y={254} tone={tone} />
      </Phase>
    </g>
  );
}

export function HeroVisual() {
  return (
    <div className="hero-visual" aria-hidden>
      <svg viewBox="0 0 560 500" className="hv-svg" role="presentation">
        <defs>
          <pattern id="hv-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1.2" className="hv-dot" />
          </pattern>
          <radialGradient id="hv-fade" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#fff" stopOpacity="1" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <mask id="hv-mask">
            <rect width="560" height="500" fill="url(#hv-fade)" />
          </mask>
        </defs>
        <rect width="560" height="500" fill="url(#hv-dots)" mask="url(#hv-mask)" />

        {/* Connectors */}
        {Object.values(PATHS).map((d) => (
          <path key={d} d={d} className="hv-edge" />
        ))}
        {Object.values(PATHS).map((d) => (
          <path key={`f-${d}`} d={d} className="hv-edge-flow" />
        ))}

        {/* Case */}
        <rect x="170" y="14" width="220" height="52" rx="14" className="hv-node hv-node--case" />
        <text x="186" y="37" className="hv-title">
          Onboarding case
        </text>
        <text x="186" y="54" className="hv-sub mono">
          CASE-1006 · synthetic
        </text>
        <g transform="translate(364 40)">
          <rect x="-9" y="-11" width="18" height="22" rx="3" className="hv-doc" />
          <path d="M-4 -4h8M-4 0h8M-4 4h5" className="hv-doc-lines" />
        </g>

        {/* Supervisor */}
        <rect x="180" y="110" width="200" height="56" rx="16" className="hv-node hv-node--supervisor" />
        <Phase from={T.intake[1]} to={T.handoff[1]}>
          <rect x="174" y="104" width="212" height="68" rx="20" className="hv-ring" />
        </Phase>
        <Phase from={T.analyse[1]} to={T.combine[1]}>
          <rect x="174" y="104" width="212" height="68" rx="20" className="hv-ring" />
        </Phase>
        <circle cx="206" cy="138" r="12" className="hv-sup-icon" />
        <path d="M200 138h12M206 132v12" className="hv-sup-glyph" />
        <text x="226" y="134" className="hv-title hv-title--inverse">
          Supervisor
        </text>
        <text x="226" y="151" className="hv-sub hv-sub--inverse">
          plans · hands off · stops
        </text>

        <Specialist x={95} title="Documents" subtitle="Document Completeness" done="3 of 3 requirements met" />
        <Specialist x={280} title="Identity" subtitle="Identity Consistency" done="consistent (retried)" tone="warning" retry />
        <Specialist x={465} title="Risk" subtitle="Risk Indicator" done="score 25/100 · medium" />

        {/* Recommendation */}
        <rect x="170" y="350" width="220" height="58" rx="16" className="hv-node" />
        <Phase from={T.combine[0]} to={T.recommend[1]}>
          <rect x="170" y="350" width="220" height="58" rx="16" className="hv-node-active" />
          <Working x={366} y={370} />
        </Phase>
        <text x="186" y="374" className="hv-title">
          Recommendation
        </text>
        <Phase from={0} to={T.recommend[1]}>
          <text x="186" y="394" className="hv-status">
            decision table R1–R7
          </text>
        </Phase>
        <Phase from={T.recommend[1]} to={1}>
          <text x="186" y="394" className="hv-status hv-status--success">
            APPROVE · 77% confidence
          </text>
          <Tick x={366} y={370} />
        </Phase>

        {/* Autonomy policy */}
        <rect x="150" y="440" width="260" height="44" rx="22" className="hv-node hv-node--policy" />
        <Phase from={0} to={T.policy[1]}>
          <text x="280" y="467" textAnchor="middle" className="hv-status">
            Autonomy policy · 6 guardrails
          </text>
        </Phase>
        <Phase from={T.policy[1]} to={1}>
          <text x="280" y="467" textAnchor="middle" className="hv-status hv-status--warning">
            ⚑ G3 confidence &lt; 0.85 → human review
          </text>
        </Phase>

        {/* Packets */}
        <Packet path={PATHS.intake} span={T.intake} />
        <Packet path={PATHS.toDocs} span={T.handoff} />
        <Packet path={PATHS.toId} span={T.handoff} />
        <Packet path={PATHS.toRisk} span={T.handoff} />
        <Packet path={PATHS.fromDocs} span={T.combine} />
        <Packet path={PATHS.fromId} span={T.combine} tone="warning" />
        <Packet path={PATHS.fromRisk} span={T.combine} />
        <Packet path={PATHS.toPolicy} span={T.policy} />
      </svg>

      {/* Floating detail cards: the typed results each agent hands on. */}
      <div className="hv-chip hv-chip--a">
        <span className="hv-chip__dot hv-chip__dot--accent" />
        <div>
          <strong>Typed hand-off</strong>
          <span>zod-validated input &amp; output</span>
        </div>
      </div>
      <div className="hv-chip hv-chip--b">
        <span className="hv-chip__dot hv-chip__dot--warning" />
        <div>
          <strong>Retried, not guessed</strong>
          <span>malformed output → attempt 2</span>
        </div>
      </div>
      <div className="hv-chip hv-chip--c">
        <span className="hv-chip__dot hv-chip__dot--success" />
        <div>
          <strong>Every attempt audited</strong>
          <span className="mono">sha256 · 9f2c…e41a</span>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useInView, usePrefersReducedMotion } from '../../hooks/useInView';
import { APP_PATH } from '../../lib/router';
import { Link } from '../common/Link';
import { AgentStack } from './AgentStack';
import { AutonomySection } from './AutonomySection';
import { ExplainSection } from './ExplainSection';
import { HeroVisual } from './HeroVisual';
import { Reveal } from './Reveal';
import { TraceDemo } from './TraceDemo';
import { TrustSection } from './TrustSection';
import { WorkflowSection } from './WorkflowSection';
import '../../styles/landing.css';

const NAV = [
  { href: '#agents', label: 'Agents' },
  { href: '#workflow', label: 'Workflow' },
  { href: '#live', label: 'Live trace' },
  { href: '#autonomy', label: 'Autonomy' },
  { href: '#trust', label: 'Trust' },
];

const STATS = [
  { value: 4, label: 'specialised agents', detail: 'each with one job' },
  { value: 6, label: 'policy guardrails', detail: 'before anything is automated' },
  { value: 3, label: 'clear outcomes', detail: 'approve, reject or refer' },
  { value: 1, label: 'component can act', detail: 'agents only recommend' },
];

/** Counts up from 0 once visible. */
function CountUp({ to }: { to: number }) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.6 });
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(reduced ? to : 0);
  useEffect(() => {
    if (!inView || reduced) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 900);
      setN(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, to]);
  return <span ref={ref}>{n}</span>;
}

/** Top bar that gains a background once the page scrolls. */
function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header className={`lp-nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="lp-container lp-nav__inner">
        <a href="#top" className="lp-brand">
          <span className="lp-brand__logo" aria-hidden>
            ✓
          </span>
          <span className="lp-brand__name">Onboarding Case Reviewer</span>
        </a>
        <nav aria-label="Sections" className="lp-nav__links">
          {NAV.map((n) => (
            <a key={n.href} href={n.href}>
              {n.label}
            </a>
          ))}
        </nav>
        <Link to={APP_PATH} className="lp-btn lp-btn--sm">
          Open reviewer
        </Link>
      </div>
    </header>
  );
}

function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <Reveal className="lp-head">
      <span className="lp-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <p>{text}</p>
    </Reveal>
  );
}

/**
 * Public landing page describing the multi-agent system. The hero's main button opens the
 * case reviewer at `/app`. All imagery is inline SVG/CSS plus one screenshot of the real app.
 */
export function LandingPage() {
  useEffect(() => {
    document.title = 'Onboarding Case Reviewer · Multi-agent onboarding review';
  }, []);

  return (
    <div className="lp" id="top">
      <LandingNav />

      <main>
        {/* Hero */}
        <section className="lp-hero">
          <div className="lp-hero__glow" aria-hidden />
          <div className="lp-container lp-hero__grid">
            <div className="lp-hero__copy">
              <span className="lp-badge">
                <span className="lp-badge__dot" /> Multi-agent review · synthetic data only
              </span>
              <h1>
                Four specialist agents.
                <br />
                <span className="lp-gradient-text">One explainable onboarding decision.</span>
              </h1>
              <p className="lp-lead">
                A supervisor coordinates agents that check documents, verify identity and score financial-crime risk in parallel, then
                recommend <b>Approve</b>, <b>Reject</b> or <b>Refer</b>. Rules make the decision, an LLM explains it, and a versioned policy
                decides whether a person signs it off.
              </p>
              <div className="lp-hero__cta">
                <Link to={APP_PATH} className="lp-btn lp-btn--lg">
                  Launch the case reviewer
                  <span aria-hidden className="lp-btn__arrow">
                    →
                  </span>
                </Link>
                <a href="#agents" className="lp-btn lp-btn--ghost lp-btn--lg">
                  Meet the agents
                </a>
              </div>
              <ul className="lp-hero__facts">
                <li>Rules decide, the LLM explains</li>
                <li>Live, streamed execution trace</li>
                <li>Every attempt audited</li>
              </ul>
            </div>
            <HeroVisual />
          </div>
        </section>

        {/* Stats */}
        <section className="lp-container lp-stats" aria-label="At a glance">
          {STATS.map((s, i) => (
            <Reveal key={s.label} delay={i * 80} className="lp-stat">
              <strong>
                <CountUp to={s.value} />
              </strong>
              <span>{s.label}</span>
              <small>{s.detail}</small>
            </Reveal>
          ))}
        </section>

        {/* Agents: sticky stacking cards */}
        <section id="agents" className="lp-section lp-section--agents">
          <div className="lp-container lp-agents">
            <div className="lp-agents__intro">
              <SectionHead
                eyebrow="The agents"
                title="Each agent does one job, with a typed contract."
                text="Every agent states its goal, validates its input and output with zod, narrates its progress, and has a cautious fallback. None of them can act on a case."
              />
              <Reveal delay={120} className="lp-legend">
                <span>
                  <i className="lp-legend__dot lp-legend__dot--done" /> done
                </span>
                <span>
                  <i className="lp-legend__dot lp-legend__dot--retried" /> retried
                </span>
                <span>
                  <i className="lp-legend__dot lp-legend__dot--failed" /> fell back
                </span>
              </Reveal>
            </div>
            <AgentStack />
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="lp-section lp-section--tint">
          <div className="lp-container">
            <SectionHead
              eyebrow="Orchestration"
              title="A supervisor runs the workflow as a graph."
              text="A custom TypeScript supervisor schedules agents in dependency waves, passes each one only what it needs, and drives an explicit run state machine from start to finish."
            />
            <WorkflowSection />
          </div>
        </section>

        {/* Live trace */}
        <section id="live" className="lp-section">
          <div className="lp-container lp-split">
            <div>
              <SectionHead
                eyebrow="Observable"
                title="Watch the agents work, step by step."
                text="Runs execute in the background and stream every hand-off, narrated step, retry and policy check over Server-Sent Events. A late viewer gets the full history replayed first."
              />
              <Reveal delay={100} as="ul" className="lp-checks">
                <li>Findings fill in as each agent finishes</li>
                <li>Retries in amber, fallbacks in red, so problems are obvious</li>
                <li>Dropped connections resume where they left off</li>
              </Reveal>
            </div>
            <Reveal delay={80}>
              <TraceDemo />
            </Reveal>
          </div>
        </section>

        {/* Rules vs LLM */}
        <section className="lp-section lp-section--tint">
          <div className="lp-container">
            <SectionHead
              eyebrow="Explainable"
              title="Rules make the decision. The LLM only writes about it."
              text="Outcomes come from deterministic, unit-tested rules. The LLM receives the outcome and non-personal facts and returns plain-language prose, so swapping or losing the model never changes a decision."
            />
            <ExplainSection />
          </div>
        </section>

        {/* Autonomy */}
        <section id="autonomy" className="lp-section">
          <div className="lp-container">
            <SectionHead
              eyebrow="Human in the loop"
              title="You choose how much the agents may do."
              text="Autonomy is granted in one versioned policy file. Every run records which policy version allowed or blocked automation, and why."
            />
            <AutonomySection />
          </div>
        </section>

        {/* Product preview */}
        <section className="lp-section lp-section--tint lp-preview-section">
          <div className="lp-container">
            <SectionHead
              eyebrow="The reviewer"
              title="Everything a reviewer needs on one screen."
              text="Cases on the left; on the right, the autonomy mode and recommendation always on top, then the live agent board, findings, execution trace and audit log."
            />
            <Reveal className="lp-preview">
              <div className="lp-preview__frame">
                <div className="lp-preview__bar" aria-hidden>
                  <i />
                  <i />
                  <i />
                  <span>localhost:5173/app</span>
                </div>
                <img src="/landing/reviewer.jpg" alt="The case reviewer showing a case list, the AI recommendation and the live agent workflow" loading="lazy" width="1440" height="900" />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="lp-section">
          <div className="lp-container">
            <SectionHead
              eyebrow="Built for audit"
              title="Safe by construction, not by promise."
              text="Each safeguard below is a concrete mechanism in the code, not a policy statement."
            />
            <TrustSection />
          </div>
        </section>

        {/* Final CTA */}
        <section className="lp-container">
          <Reveal className="lp-cta">
            <div className="lp-cta__orbs" aria-hidden>
              <i />
              <i />
              <i />
            </div>
            <h2>Review your first synthetic case.</h2>
            <p>Six sample cases are ready: a clean approval, a sanctions hard stop, missing documents, and more.</p>
            <Link to={APP_PATH} className="lp-btn lp-btn--lg lp-btn--inverse">
              Launch the case reviewer
              <span aria-hidden className="lp-btn__arrow">
                →
              </span>
            </Link>
          </Reveal>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer__inner">
          <span>Onboarding Case Reviewer · a demonstration using synthetic data only. Not a real bank or real customers.</span>
          <span>React · Node · TypeScript · SQLite · zod</span>
        </div>
      </footer>
    </div>
  );
}

# Multi-Agent Onboarding Case Reviewer

A full-stack TypeScript application in which four specialised agents work together to review a
**synthetic** banking onboarding case. A supervisor coordinates them and they produce a single,
explainable recommendation: **Approve**, **Reject** or **Refer for manual review**. A versioned
autonomy policy then decides whether that recommendation can be executed automatically or must
wait for a person.

> ⚠️ **Synthetic data only.** Every name, ID number (`SYN-*`), postcode (`ZZ*`), e-mail domain
> (`*.example.test`) and company in this repository is invented. The API rejects any case that
> does not include `"synthetic": true`.

![stack](https://img.shields.io/badge/stack-React%20%7C%20Express%20%7C%20SQLite%20%7C%20zod-4f46e5)

---

## Contents
1. [Quick start](#quick-start)
2. [Architecture](#architecture)
3. [Agent responsibilities](#agent-responsibilities)
4. [Workflow and orchestration](#workflow-and-orchestration)
5. [Autonomy modes and policy](#autonomy-modes-and-policy)
6. [Failure and retry handling](#failure-and-retry-handling)
7. [Auditability and explainability](#auditability-and-explainability)
8. [API](#api)
9. [Testing](#testing)
10. [Assumptions](#assumptions)
11. [Completed functionality](#completed-functionality)
12. [Known limitations](#known-limitations)
13. [Security considerations](#security-considerations)
14. [Productionisation](#productionisation)
15. [Increasing autonomy safely](#increasing-autonomy-safely)
16. [AI tooling disclosure and personal decisions](#ai-tooling-disclosure-and-personal-decisions)

---

## Quick start

**Prerequisites:** Node.js ≥ 20 and npm ≥ 10. No external services are needed: SQLite is embedded
and the default LLM provider is an offline mock.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run db:seed
```

```bash
npm run dev
```

- Web UI: http://localhost:5173
- API: http://localhost:4000/api (the Vite dev server proxies `/api`)

On first boot, the API seeds the six synthetic sample cases into an empty database
automatically. **Reset demo data** in the UI, or `npm run db:seed`, restores them.

| Script | What it does |
|---|---|
| `npm run dev` | Runs API (tsx watch) and web (Vite) together |
| `npm test` | Backend test suite (vitest, 35 tests) |
| `npm run typecheck` | Strict `tsc --noEmit` for both workspaces |
| `npm run build` | Compiles the backend to `backend/dist` and bundles the frontend |
| `npm run db:seed` | Resets the database to the synthetic sample cases |

**Using a real LLM (optional):** set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env`.
The LLM only writes explanations. Every decision is the same whichever provider is used.

### Demo walkthrough
1. Select **CASE-1001** → *Human review on exception only* → **Run agent review**. The case is
   approved automatically, and the action is attributed to `autonomy-policy/1.0.0`.
2. Select **CASE-1006** → *Human approval required* → **Run**. The agents recommend Approve at 77%
   confidence, and the run waits for your decision in the review panel.
3. Select **CASE-1005**, set *Failure simulation* to **Permanent: Risk agent unavailable**, then run.
   The risk agent shows red (fallback used), the recommendation becomes Refer, and nothing is executed.
4. Try a **Transient** failure. The agent shows amber ("Retried · N attempts") and the run still completes.
5. Open **Execution trace** and **Audit log** to see every hand-off, attempt, input hash and policy guardrail.

---

## Architecture

```
┌──────────────────────── frontend (React + Vite, plain CSS) ────────────────────────┐
│  CaseList │ CaseDetail → OutcomeBanner · RunControls · HumanReviewPanel ·          │
│           │              AgentFindings · ExecutionTimeline · CaseProfile · AuditLog │
└──────────────────────────────────────┬──────────────────────────────────────────────┘
                                       │ REST/JSON (types imported from backend contracts)
┌──────────────────────────────────────▼──────────────────────────────────────────────┐
│ backend (Express + TypeScript)                                                     │
│                                                                                    │
│  routes/ ──► orchestrator/Supervisor ──► orchestrator/agentRunner ──► agents/*     │
│     │              │   (workflow graph,        (retry, timeout,        (rules +    │
│     │              │    state machine)          contract checks)        LLM text)  │
│     │              ▼                                                               │
│     │        autonomy/policy ──(authorised?)──► actions/actionExecutor  ◄── ONLY   │
│     │                                                 │                side effects │
│     ▼                                                 ▼                            │
│  contracts/ (zod)                         db/ (SQLite: cases, runs, agent_audit,   │
│                                                trace_events, actions, reviews)     │
│  llm/ LLMProvider ── MockLLMProvider (default) | AnthropicLLMProvider              │
└────────────────────────────────────────────────────────────────────────────────────┘
```

```
backend/src
├── agents/            # one folder per agent: agent.ts (contract + LLM) + rules.ts (pure decisions)
├── orchestrator/      # supervisor.ts, workflow.ts (DAG), agentRunner.ts, stateMachine.ts, faultInjection.ts
├── autonomy/          # policy.ts — the single place autonomy is granted
├── actions/           # actionExecutor.ts — the only component that changes a case outcome
├── contracts/         # zod schemas: case, agent I/O, workflow — the typed contracts
├── db/                # migrations, repositories, seed
├── llm/               # LLMProvider interface, mock + Anthropic
├── routes/            # HTTP layer, request validation, error handling
├── config/ lib/       # validated env, logger, hashing, time helpers
├── container.ts       # composition root (dependency injection)
└── app.ts / server.ts
frontend/src
├── api/ hooks/ lib/   # typed API client, data hooks, formatters
└── components/        # cases/ detail/ findings/ trace/ review/ common/ layout/
sample-data/           # six synthetic onboarding cases (JSON)
docs/PLAN.md           # build plan and requirements checklist
```

**Key design principles**
- **Rules decide, the LLM explains.** Each agent computes its outcome with deterministic, unit-tested
  rule functions (`rules.ts`). The LLM receives only that outcome and a list of non-PII facts, and is
  asked to phrase an explanation. If the LLM fails, a deterministic template is used instead, so an
  LLM outage can never change or block a decision.
- **Recommendation ≠ action.** Agents have no access to repositories or the executor. Their
  `AgentContext` holds only `llm`, `runId`, `attempt` and an `AbortSignal`. Only
  `actionExecutor.ts` writes to `actions` or changes a case's outcome, and only with an explicit
  authorisation (a policy version or a named human).
- **Contracts at every boundary.** The API validates HTTP bodies with zod. The runner validates
  agent inputs before execution and agent outputs after execution, and validates fallbacks too.
  The DB layer re-validates rows on read. The frontend imports the same contract types (type-only).

---

## Agent responsibilities

| Agent | Goal | Input (contract) | Output (contract) | Fallback when it fails |
|---|---|---|---|---|
| **Document Completeness** | Work out which documents this applicant needs and whether each requirement is met by a valid, current, verified document | customer type, product, employment status, turnover, documents, application date | `COMPLETE`/`INCOMPLETE`, requirement checklist, problem documents, completeness score | `INCOMPLETE` + CRITICAL finding |
| **Identity Consistency** | Check that the declared identity matches the identity evidence | name, DOB, nationality, ID details, postcode, documents, application date | `CONSISTENT`/`MINOR_DISCREPANCIES`/`INCONSISTENT`, list of checks (critical flag), match score | `INCONSISTENT` + CRITICAL finding |
| **Risk Indicator** | Assess financial-crime risk and produce an explainable score | screening results, PEP, adverse media, country risk, turnover, employment, company/UBOs | `LOW`/`MEDIUM`/`HIGH`/`PROHIBITED`, score 0-100, weighted factors | `HIGH` (score 99) + CRITICAL finding |
| **Recommendation** | Combine the specialists' typed findings into APPROVE / REJECT / REFER with an explainable basis | the three upstream outputs, **each wrapped as `{ degraded, output }`** | decision, confidence, `hardStop`, ordered `basis` (rules fired), `exceptions` | `REFER`, confidence 0 |

Every agent implements the same interface (`backend/src/agents/types.ts`):
`name`, `goal`, `inputSchema`, `outputSchema`, `execute(input, ctx)`, `fallback(reason)`.
Fallbacks are always conservative: a failed agent can never look like "all clear".

**Recommendation decision table** (`agents/recommendation/rules.ts`). Every rule is evaluated, so
the basis lists *all* contributing reasons. Precedence is REJECT > REFER > APPROVE.

| Rule | Condition | Outcome |
|---|---|---|
| R1 | Risk `PROHIBITED` (confirmed sanctions match) from a non-degraded agent | REJECT (hard stop) |
| R2 | Any upstream agent degraded (fallback output) | REFER |
| R3 | Documents incomplete | REFER |
| R4 | Identity inconsistent, or minor discrepancies | REFER |
| R5 | Risk `HIGH` | REFER |
| R6 | Risk `MEDIUM` | APPROVE at reduced confidence |
| R7 | Everything clear | APPROVE (confidence = 0.97 − 0.008 × risk score) |

---

## Workflow and orchestration

The workflow is a **declarative DAG** (`orchestrator/workflow.ts`). Each node declares its agent,
phase, dependencies and a `selectInput` function. `selectInput` is the **controlled hand-off**: each
agent gets only the slice of state it needs (least privilege), shaped to its input contract.

```
              ┌─► Document Completeness ─┐
case ─► start ├─► Identity Consistency ──┼─► Recommendation ─► Autonomy policy ─┬─► ActionExecutor (auto)
              └─► Risk Indicator ────────┘                                       └─► Awaiting human ─► ActionExecutor
```

The **Supervisor** (`orchestrator/supervisor.ts`):
1. checks the graph at start-up (unique nodes, known dependencies, no cycles);
2. schedules nodes in **waves**: every node whose dependencies are complete runs in parallel;
3. drives the **run state machine** and rejects illegal transitions;
4. persists each agent result, then asks the **autonomy policy** whether the recommendation may be executed;
5. calls the **ActionExecutor** (if authorised) or parks the run for a human.

**Run state machine** (`orchestrator/stateMachine.ts`)
```
PENDING → ANALYSING → RECOMMENDING ─┬─► COMPLETED                (policy auto-executed)
                                    └─► AWAITING_HUMAN_REVIEW ─┬─► COMPLETED  (human decided)
                                                               └─► SUPERSEDED (newer run started)
any non-terminal state → FAILED
```

**Termination conditions**
1. Every node has a terminal result (genuine or fallback).
2. Each agent stops after `AGENT_MAX_ATTEMPTS` attempts. Each attempt is capped by `AGENT_TIMEOUT_MS`.
   An input-contract violation stops immediately, because retrying would not help.
3. Deadlock guard: if a scheduling wave has no runnable nodes, or the run exceeds N waves, it fails.
4. The run waits in `AWAITING_HUMAN_REVIEW` until a reviewer decides.
5. Any unexpected orchestrator error sets the run to `FAILED`, and **no action is executed**.

---

## Autonomy modes and policy

| Mode | Behaviour |
|---|---|
| `HUMAN_APPROVAL_REQUIRED` | Every recommendation waits for a named human. Nothing executes automatically. |
| `EXCEPTION_ONLY` | The recommendation executes automatically only if **all** guardrails pass. Otherwise it goes to a human. |

Guardrails (`autonomy/policy.ts`, version `autonomy-policy/1.0.0`):

| Id | Guardrail |
|---|---|
| G1 | Decision is APPROVE or REJECT, not REFER |
| G2 | No degraded agents |
| G3 | Confidence ≥ `AUTO_EXECUTE_MIN_CONFIDENCE` (default 0.85) |
| G4 | The Recommendation agent raised no exceptions |
| G5 | Automatic rejection only for **hard stops** (no discretionary auto-declines) |
| G6 | Automatic approval never for HIGH/PROHIBITED risk |

The pass/fail result of every guardrail is stored with the run and shown in the trace.

**Human review rules:** the reviewer must give a name. A justification of at least 10 characters
is required when the reviewer *overrides* the AI or decides a case the AI *referred*. The review
records whether the human agreed with the AI, which is the data needed to measure automation
quality over time.

---

## Failure and retry handling

`orchestrator/agentRunner.ts` runs every agent with:
- **input contract validation**: a violation is recorded and the fallback is used immediately (no retry);
- a **per-attempt timeout** with an `AbortSignal`, so in-flight LLM calls are cancelled;
- **output contract validation**: incomplete or malformed output counts as a failed attempt;
- **bounded retries** with exponential backoff (`base × 2^(attempt−1)`);
- a **conservative fallback** once attempts run out, marked `degraded: true`.

In the UI: **green = done**, **amber = retried and recovered**, **red = failed, fallback used**.

**Fault injection** (`orchestrator/faultInjection.ts`) lets tests and the UI's *Failure simulation*
menu make an agent throw, return malformed output, or time out for N attempts. It lives in the
orchestrator; the agents contain no test hooks.

> Real example: during development, the output contract caught a genuine bug. Rule codes such as
> `R7_ALL_CHECKS_PASSED` broke the `Finding.code` pattern. The Recommendation agent degraded
> gracefully to REFER instead of producing an invalid result.

---

## Auditability and explainability

| Store | Content |
|---|---|
| `agent_audit` | **One row per agent attempt**, including failures and fallbacks: SHA-256 hash of the canonical input, output JSON, error, start/finish timestamps, duration |
| `trace_events` | Ordered orchestration log: run start, state transitions, hand-offs, attempts, policy evaluation, human review, action |
| `agent_results` | The final result that each agent handed downstream |
| `workflow_runs` | Recommendation (with basis), policy evaluation, autonomy mode, status |
| `actions` | Executed actions with authorisation type (`AUTONOMY_POLICY`/`HUMAN`), who or what authorised them, and the justification. `UNIQUE(case_id)` makes them idempotent |
| `human_reviews` | Reviewer, decision, agreement with the AI, comment |

The input hash uses canonical JSON (sorted keys), so the same input always produces the same hash.
Auditors can confirm that retries used identical inputs and can replay any agent deterministically.

---

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Liveness + LLM provider |
| GET | `/api/agents` | Agent goals, workflow graph, policy version |
| GET | `/api/cases` | Case summaries with the latest AI recommendation |
| POST | `/api/cases` | Create or upload a case (validated against `OnboardingCaseInputSchema`) |
| GET | `/api/cases/:id` | Full case |
| GET | `/api/cases/:id/runs` | Run history |
| POST | `/api/cases/:id/runs` | Start a review `{ autonomyMode, faults? }` → `RunDetail` |
| GET | `/api/runs/:id` | `RunDetail`: run, agent results, audit, trace, actions, reviews |
| POST | `/api/runs/:id/review` | Human decision `{ reviewer, decision, comment }` |
| POST | `/api/admin/reset` | Re-seed synthetic data (disabled when `NODE_ENV=production`) |

Errors always use the shape `{ error: { code, message, details? } }`.

---

## Testing

```bash
npm test
```

35 backend tests (`backend/tests`), using an in-memory SQLite database and the deterministic mock LLM:
- **Agent rules**: document requirements and freshness, identity checks (including a guard that check details contain no raw PII), risk scoring, recommendation decision table.
- **Autonomy policy**: each guardrail, both modes.
- **Supervisor integration**: auto-execution vs human approval, hand-off ordering, transient retry (amber), permanent failure with fallback (red, no action), per-attempt timeout, LLM outage leaving decisions unchanged, one audit row per attempt with a stable input hash, invalid state transitions.
- **HTTP API** (supertest): synthetic-only validation, the full create → run → review → execute flow, override and referral justification, idempotency (409 on re-action), duplicate references.

---

## Assumptions
- Screening results (sanctions, PEP, adverse media) arrive **already computed** as case attributes. Real screening would happen upstream.
- Document "verification" status is provided by an upstream document-verification service. The agents reason about status, dates and the extracted fields; they do not perform OCR or image analysis.
- Document freshness and ID expiry are judged against the case's `submittedDate`, not the wall clock. This keeps outcomes deterministic and reproducible.
- A case can be actioned once (APPROVED/REJECTED are final). A new run on a case that is awaiting review **supersedes** the pending run.
- Thresholds and weights (90-day documents, risk weights, 0.85 confidence) are illustrative and would be set by the risk and compliance owners.
- Runs execute synchronously within the HTTP request. With the mock LLM a run takes milliseconds.

## Completed functionality
- [x] Create (JSON template editor), upload (`.json` file) and select synthetic cases
- [x] Case data: customer profile, identity, address, employment, company and UBOs, documents, risk indicators
- [x] Four specialised agents with goals, zod I/O contracts and fallbacks
- [x] Supervisor with a DAG workflow, parallel waves, controlled hand-offs and a state machine
- [x] APPROVE / REJECT / REFER with confidence, hard-stop flag, rule basis and narrative explanation
- [x] Execution trace timeline, agent findings, audit log and final outcome in the UI
- [x] Retry, timeout, contract validation, fallback and fault injection
- [x] Two autonomy modes with a versioned policy and human review (including override justification)
- [x] Per-attempt audit rows (input hash, output, timestamps), idempotent action execution
- [x] 35 automated tests, strict TypeScript (no `any`) on both tiers

## Known limitations
- **No authentication or authorisation.** The reviewer name is free text. Production would use SSO with role-based permissions and maker-checker controls.
- **Runs are synchronous** in the request and not resumable after a process crash. A durable job queue would fix this (see below).
- **SQLite with a single process**, so it does not scale horizontally.
- Thresholds, weights and the document checklist are illustrative, not regulatory guidance.
- No frontend component tests yet. The test effort went into the backend workflow logic.
- The Anthropic provider is minimal (no streaming, no token or cost tracking), and its explanations are not checked for consistency with the decision beyond prompting.
- `/admin/reset` exists for demos (it is disabled in production mode).

## Security considerations
- **Synthetic-only enforcement:** schema-level `synthetic: true`, synthetic identifier conventions, and a UI banner.
- **Least-privilege agents:** each agent gets only the data its hand-off selects. Agents cannot reach the DB or the executor.
- **PII minimisation towards the LLM:** agents send outcome codes and generic facts. Check details deliberately avoid names and ID numbers, and a unit test enforces this. The system prompt forbids changing the outcome.
- **No secrets in code:** configuration comes from `.env` and is validated at start-up. `.env` is git-ignored and `.env.example` contains no keys.
- **HTTP hardening:** `helmet` security headers, CORS restricted to the configured origin, 256 KB body limit, zod validation of every body, parameterised SQL only, internal errors never leaked to clients.
- **Logging:** the request logger records only method, URL and status code, never case payloads. Authorization headers are redacted.
- **Integrity:** append-only audit tables, a `UNIQUE(case_id)` constraint on actions, and all action writes in one transaction.

## Productionisation
1. **Identity and access:** OIDC/SSO; roles such as *analyst*, *senior reviewer* and *policy admin*; four-eyes approval for overrides; the authenticated user identity recorded on every review and action.
2. **Durable orchestration:** move runs to a queue or workflow engine (e.g. BullMQ, Temporal or AWS Step Functions) so they survive restarts and can be retried idempotently. The UI would follow progress over SSE or WebSockets.
3. **Data:** PostgreSQL with migrations (the forward-only migration design carries over); encryption at rest; field-level encryption for PII; retention policies; audit tables made WORM (write-once).
4. **Integrations:** replace the case attributes with adapters for screening, document verification (IDV) and company registries, each behind its own typed contract and circuit breaker.
5. **Observability:** OpenTelemetry traces keyed by `runId`; metrics for agent latency, retry and fallback rates, automation rate, and human-override rate; alerting on fallback spikes.
6. **LLM governance:** prompt and version registry, evaluation suite, PII redaction gateway, cost and latency budgets, and a check that each explanation agrees with its rule outcome.
7. **Delivery:** CI running lint, typecheck, tests and dependency scanning; container images; infrastructure as code; staged environments with synthetic data only outside production.

## Increasing autonomy safely
Autonomy is granted in **one versioned place** (`autonomy/policy.ts`). Raising it is a reviewable
policy change, not code scattered across agents. A credible path:

1. **Shadow mode (now):** run `HUMAN_APPROVAL_REQUIRED` and record whether humans agree with the AI (`agrees_with_recommendation`). This produces precision and recall per decision type and segment.
2. **Narrow automation:** enable `EXCEPTION_ONLY` for the safest slice only, e.g. low-risk individual current accounts with confidence ≥ 0.95. Hard-stop rejections are already deterministic.
3. **Tune by evidence:** lower thresholds or widen segments only when the measured override rate stays below an agreed tolerance over a minimum sample. Each change ships as a new policy version, and runs record which version authorised them.
4. **Safety nets:** random sampling of auto-executed cases for quality-assurance review; kill switch (set the mode back to human approval); per-day automation caps; automatic fallback to human review when fallback or retry rates spike.
5. **Reversible actions first:** automate actions that can be undone (e.g. provisional account opening with limits) before irreversible ones.
6. **Never automate:** discretionary rejections, sanctions disambiguation, and overrides of hard stops. G5 already encodes the first of these.

---

## AI tooling disclosure and personal decisions

**AI tools used:** this project was built with **Claude Code** (Anthropic, model Claude Opus 5.5) as
a pair-programming assistant. It generated most of the code, tests and documentation from the
requirements and the `CLAUDE.md` engineering rules written by the developer.

**Decisions made by the developer** (set out in `CLAUDE.md` before implementation began):
- Stack: React + Vite, Node + Express, SQLite via better-sqlite3, zod, vitest, and a custom orchestrator instead of a framework.
- *Decisions come from rules; the LLM only writes explanations.*
- *Agents never execute actions; only `actionExecutor.ts` does.*
- Every agent must have a goal, zod input and output schemas, and a failure fallback.
- An audit row for every agent run (input hash, output, timestamp).
- UI rules: light theme, one accent colour, list/detail layout, a vertical timeline with green/amber/red status badges, autonomy mode and final recommendation always at the top.

**Decisions proposed during implementation with the AI assistant and accepted by the developer:**
DAG wave scheduling, a `{ degraded, output }` envelope for downstream agents, policy guardrails
G1-G6, judging documents against `submittedDate`, a `UNIQUE(case_id)` constraint for action
idempotency, fault injection placed in the orchestrator, and requiring justification when a
reviewer decides a referred case.

> _Candidate: review and edit this section so it accurately reflects your own contributions before submitting._

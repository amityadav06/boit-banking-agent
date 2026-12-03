# Build Plan — Multi-Agent Onboarding Case Reviewer

This is the working plan for the project. It captures the requirements, the architecture
decisions and the step-by-step build order. Items are ticked as they are completed.

## 1. Requirements checklist

### Functional
- [x] Create / upload / select a synthetic onboarding case (guided form, start from a sample, JSON upload/paste, case list)
- [x] Case data: customer profile, identity, address, employment/company, documents, risk indicators
- [x] ≥ 3 specialised agents (we have 4): Document Completeness, Identity Consistency, Risk Indicator, Recommendation
- [x] Each agent has one clearly defined responsibility
- [x] Structured, typed (zod-validated) outputs passed between agents
- [x] Supervisor/orchestrator coordinates the workflow
- [x] Final recommendation: APPROVE / REJECT / REFER, with explanation of basis
- [x] UI shows execution trace, agent findings, final outcome
- [x] Graceful handling of agent failure / incomplete (schema-invalid) output
- [x] Autonomy modes: `HUMAN_APPROVAL_REQUIRED`, `EXCEPTION_ONLY`
- [x] Synthetic data only

### Engineering
- [x] Strict TypeScript (no `any`) on both tiers
- [x] Clear frontend/backend separation (npm workspaces, REST API)
- [x] Explicit agent responsibilities (goal / input / output / fallback)
- [x] Typed contracts between agents (`backend/src/contracts`)
- [x] Workflow state management (explicit state machine, persisted)
- [x] Controlled hand-offs (declarative workflow graph, typed input selectors)
- [x] Defined termination conditions
- [x] Failure + retry handling (bounded retries, backoff, timeout, fallback)
- [x] Auditability (per-attempt audit rows with input hash) and explainability
- [x] Separation of AI recommendation vs executable action (`actionExecutor.ts` only)
- [x] Credible path to autonomous operation (policy engine, README section)

### Deliverables
- [x] Source code, setup instructions, `.env.example`
- [x] Synthetic sample data + schema + seed script
- [x] README (architecture, agents, orchestration, assumptions, limitations, security, productionisation, autonomy roadmap, AI tool disclosure)
- [x] Meaningful automated tests
- [x] Clear commit history

## 2. Architecture

```
frontend (React + Vite)  ──HTTP/JSON──►  backend (Express)
                                          │
                                          ├─ routes/          HTTP layer, zod request validation
                                          ├─ orchestrator/    Supervisor, workflow graph, state machine, retry runner
                                          ├─ agents/          4 specialised agents (rules decide, LLM explains)
                                          ├─ contracts/       zod schemas = the typed contracts
                                          ├─ autonomy/        policy: may this recommendation auto-execute?
                                          ├─ actions/         actionExecutor.ts — the ONLY side-effecting component
                                          ├─ llm/             LLMProvider interface, Mock (default) + Anthropic
                                          └─ db/              SQLite schema, migrations, seed, repositories
```

### Workflow (DAG)

```
              ┌─► DocumentCompletenessAgent ─┐
case ─► start ├─► IdentityConsistencyAgent ──┼─► RecommendationAgent ─► AutonomyPolicy ─► ActionExecutor | AwaitingHuman
              └─► RiskIndicatorAgent ────────┘
```

### Run state machine

```
PENDING → ANALYSING → RECOMMENDING → (AWAITING_HUMAN_REVIEW → COMPLETED) | COMPLETED
                         any state → FAILED (unrecoverable orchestrator error)
```

Termination conditions:
1. All graph nodes reached a terminal status (SUCCEEDED / FAILED-with-fallback).
2. Each agent stops after `maxAttempts` (default 3) or on per-attempt timeout.
3. Run stops at `AWAITING_HUMAN_REVIEW` until a reviewer decision arrives (then COMPLETED).
4. Global run guard: unexpected orchestrator error → FAILED, no action executed.

## 3. Build steps

1. [x] Repo scaffold, CLAUDE.md, this plan
2. [x] Backend scaffold — TS config, Express app, env config, logger
3. [x] Contracts (zod) + DB schema, repositories, synthetic seed data
4. [x] Agents, LLM provider, orchestrator (retry runner, workflow graph, state machine)
5. [x] Autonomy policy, action executor, REST routes, automated tests
6. [x] React frontend (case list, detail, timeline, findings, review panel, upload)
7. [x] End-to-end verification, README, commit history

## 4. Iteration 2 — live agentic experience (after first review)

Feedback: the UI showed the final result in one step, like a normal backend response, which
hid the agents' collaboration.

8. [x] Background run execution (`202 Accepted`) with Server-Sent Events trace stream (replay + resume)
9. [x] Agent progress narration (`AGENT_PROGRESS`) and realistic mock LLM latency
10. [x] Live agent workflow board, progressive findings, streaming timeline
11. [x] Restart recovery for interrupted runs; tests for streaming and recovery
12. [x] README condensed; deep dives moved to `docs/ARCHITECTURE.md` and `docs/API.md`

## 5. Iteration 3 — guided case creation (after second review)

Feedback: creating a case meant editing raw JSON, which is not a realistic way to capture an
onboarding application.

13. [x] `GET /api/samples` exposes the bundled synthetic scenarios
14. [x] Guided form with one section per part of the case contract; type-aware document cards,
    beneficial owners for companies, and a synthetic applicant generator
15. [x] "Start from a sample" and "Upload JSON" both load into the form for review before creation
16. [x] Server (zod) validation errors are mapped onto the matching form fields
17. [x] Tests: generated cases satisfy the API contract; dot-path, copy and import helpers
18. [x] Themed `Select` and `DatePicker` (no UI library) replace every native dropdown and date
    input; keyboard and screen-reader support follows the WAI-ARIA combobox and grid patterns
19. [x] Comment pass: every source file has a header or documented exports explaining intent

## 6. Iteration 4 — landing page

20. [x] History-API routing without a router dependency: landing at `/`, reviewer at `/app`
21. [x] Landing page about the agent system: animated SVG hero of the real topology, sticky
    stacking agent cards with animated read-outs, workflow pipeline, live trace replay,
    rules-vs-LLM explanation, interactive autonomy modes, safeguards grid, product screenshot
22. [x] Content mirrors the real rules and sample case CASE-1006; reduced-motion and mobile layouts

## 7. Iteration 5 — deployment

23. [x] Single-service production mode: Express serves `frontend/dist` with SPA fallback and
    immutable asset caching; `npm start` at the repo root
24. [x] `ALLOW_DEMO_RESET` so a public demo can restore its synthetic sample cases
25. [x] Render Blueprint (`render.yaml`), verified with a clean `npm ci` build and a production run

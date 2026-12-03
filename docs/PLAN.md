# Build Plan — Multi-Agent Onboarding Case Reviewer

This is the working plan for the project. It captures the requirements, the architecture
decisions and the step-by-step build order. Items are ticked as they are completed.

## 1. Requirements checklist

### Functional
- [ ] Create / upload / select a synthetic onboarding case (JSON upload + template editor + list)
- [ ] Case data: customer profile, identity, address, employment/company, documents, risk indicators
- [ ] ≥ 3 specialised agents (we have 4): Document Completeness, Identity Consistency, Risk Indicator, Recommendation
- [ ] Each agent has one clearly defined responsibility
- [ ] Structured, typed (zod-validated) outputs passed between agents
- [ ] Supervisor/orchestrator coordinates the workflow
- [ ] Final recommendation: APPROVE / REJECT / REFER, with explanation of basis
- [ ] UI shows execution trace, agent findings, final outcome
- [ ] Graceful handling of agent failure / incomplete (schema-invalid) output
- [ ] Autonomy modes: `HUMAN_APPROVAL_REQUIRED`, `EXCEPTION_ONLY`
- [ ] Synthetic data only

### Engineering
- [ ] Strict TypeScript (no `any`) on both tiers
- [ ] Clear frontend/backend separation (npm workspaces, REST API)
- [ ] Explicit agent responsibilities (goal / input / output / fallback)
- [ ] Typed contracts between agents (`backend/src/contracts`)
- [ ] Workflow state management (explicit state machine, persisted)
- [ ] Controlled hand-offs (declarative workflow graph, typed input selectors)
- [ ] Defined termination conditions
- [ ] Failure + retry handling (bounded retries, backoff, timeout, fallback)
- [ ] Auditability (per-attempt audit rows with input hash) and explainability
- [ ] Separation of AI recommendation vs executable action (`actionExecutor.ts` only)
- [ ] Credible path to autonomous operation (policy engine, README section)

### Deliverables
- [ ] Source code, setup instructions, `.env.example`
- [ ] Synthetic sample data + schema + seed script
- [ ] README (architecture, agents, orchestration, assumptions, limitations, security, productionisation, autonomy roadmap, AI tool disclosure)
- [ ] Meaningful automated tests
- [ ] Clear commit history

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
2. [ ] Backend scaffold — TS config, Express app, env config, logger
3. [ ] Contracts (zod) + DB schema, repositories, synthetic seed data
4. [ ] Agents, LLM provider, orchestrator (retry runner, workflow graph, state machine)
5. [ ] Autonomy policy, action executor, REST routes, automated tests
6. [ ] React frontend (case list, detail, timeline, findings, review panel, upload)
7. [ ] End-to-end verification, README, commit history

# Architecture and design

Detailed design notes. For a summary, see the [README](../README.md).

## Contents
1. [Code layout](#code-layout)
2. [Agents](#agents)
3. [Workflow, hand-offs and state](#workflow-hand-offs-and-state)
4. [Failure and retry handling](#failure-and-retry-handling)
5. [Live execution streaming](#live-execution-streaming)
6. [Autonomy policy](#autonomy-policy)
7. [Action execution](#action-execution)
8. [Audit and explainability data](#audit-and-explainability-data)

---

## Code layout

```
backend/src
├── agents/            # one folder per agent: agent.ts (contract, narration, LLM) + rules.ts (pure decisions)
├── orchestrator/      # supervisor.ts, workflow.ts (DAG), agentRunner.ts, stateMachine.ts,
│                      # runEvents.ts (event bus), faultInjection.ts, runQueries.ts
├── autonomy/          # policy.ts: the single place where autonomy is granted
├── actions/           # actionExecutor.ts: the only component that changes a case outcome
├── contracts/         # zod schemas: case, agent I/O, workflow (the typed contracts)
├── db/                # forward-only migrations, repositories, seed
├── llm/               # LLMProvider interface, mock (default) and Anthropic providers
├── routes/            # HTTP layer, request validation, SSE, error handling
├── config/ lib/       # validated env, logger, hashing, dates, timeouts
└── container.ts       # composition root (dependency injection)

frontend/src
├── api/               # typed API client (types imported type-only from backend contracts)
├── Root.tsx           # page switch: landing page at /, reviewer (App.tsx) at /app
├── hooks/             # useAsync, useCaseReview, useRunStream (EventSource), useInView, usePopover
├── lib/               # runProgress (trace → live node state), formatters, router, dates, case-draft helpers
│                      # (dot paths, synthetic case generator, JSON import normalisation)
└── components/        # landing/ (marketing page) cases/ (list, new-case dialog, form sections) detail/ findings/
                       # trace/ review/ common/ (incl. form fields) layout/
```

## Agents

Every agent implements `Agent<K>` (`backend/src/agents/types.ts`):

| Member | Purpose |
|---|---|
| `goal` | One-sentence responsibility (shown in the UI) |
| `inputSchema` / `outputSchema` | zod contracts, validated by the runner on every attempt |
| `execute(input, ctx)` | Applies the rules, narrates progress, asks the LLM to phrase an explanation |
| `fallback(reason)` | Conservative output used when the agent cannot succeed; never "all clear" |

`AgentContext` contains `runId`, `attempt`, `llm`, `signal` (abort on timeout) and `progress(step)`.
It deliberately has **no** repositories, executor or HTTP clients: agents can reason, explain and
narrate, but they cannot act.

| Agent | Decides | Output |
|---|---|---|
| Document Completeness | Required documents for this applicant; whether each requirement is met by a verified, unexpired, recent (≤ 90 days for dated documents) document | `COMPLETE`/`INCOMPLETE`, checklist, problem documents, score |
| Identity Consistency | Primary ID present; name (fuzzy), DOB and ID number match; ID unexpired; age ≥ 18; proof-of-address postcode | `CONSISTENT`/`MINOR_DISCREPANCIES`/`INCONSISTENT`, checks (with a critical flag), score |
| Risk Indicator | Weighted factors: sanctions, PEP, adverse media, country risk, cash intensity, turnover vs income, opaque ownership, new company | `LOW`/`MEDIUM`/`HIGH`/`PROHIBITED`, score 0-100, factors |
| Recommendation | Decision table over the three upstream outputs, each received as `{ degraded, output }` | decision, confidence, `hardStop`, `basis`, `exceptions` |

### Recommendation decision table

All rules are evaluated, so the basis lists every contributing reason. Precedence is REJECT > REFER > APPROVE.

| Rule | Condition | Outcome |
|---|---|---|
| R1 | Risk `PROHIBITED` (confirmed sanctions match) from a non-degraded agent | REJECT (hard stop, confidence 0.98) |
| R2 | Any upstream agent degraded (fallback output) | REFER |
| R3 | Documents incomplete | REFER |
| R4 | Identity inconsistent, or minor discrepancies | REFER |
| R5 | Risk `HIGH` | REFER |
| R6 | Risk `MEDIUM` | APPROVE at reduced confidence |
| R7 | Everything clear | APPROVE (confidence = 0.97 − 0.008 × risk score) |

### Role of the LLM

The LLM receives the rule-derived outcome and a list of non-PII facts. It returns prose only.
`explainSafely` falls back to a deterministic template if the LLM fails, so an outage cannot
change or block a decision. The mock provider adds configurable latency
(`MOCK_LLM_LATENCY_MS`) so the workflow is visible in the UI; its text is deterministic.

## Workflow, hand-offs and state

The workflow is a declarative DAG (`orchestrator/workflow.ts`), validated at start-up for
unique nodes, known dependencies and no cycles.

```
              ┌─► Document Completeness ─┐
case ─► start ├─► Identity Consistency ──┼─► Recommendation ─► Autonomy policy ─┬─► ActionExecutor (auto)
              └─► Risk Indicator ────────┘                                       └─► Awaiting human ─► ActionExecutor
```

- **Wave scheduling:** every node whose dependencies are complete runs in parallel (`Promise.all`).
- **Controlled hand-off:** each node's `selectInput` builds the agent's input from state: only
  the fields that agent needs, shaped to its contract. A missing upstream result raises `HandoffError`.

**Run state machine** (`orchestrator/stateMachine.ts`). Illegal transitions throw.

```
PENDING → ANALYSING → RECOMMENDING ─┬─► COMPLETED                (policy auto-executed)
                                    └─► AWAITING_HUMAN_REVIEW ─┬─► COMPLETED  (human decided)
                                                               └─► SUPERSEDED (newer run started)
any non-terminal state → FAILED
```

**Termination conditions**
1. Every node has a terminal result (genuine or fallback).
2. Per agent: at most `AGENT_MAX_ATTEMPTS` attempts, each capped by `AGENT_TIMEOUT_MS`. An input-contract violation stops immediately.
3. Deadlock guard: a wave with no runnable nodes, or more waves than nodes, fails the run.
4. The run waits in `AWAITING_HUMAN_REVIEW` until a reviewer decides.
5. Any unexpected orchestrator error sets the run to `FAILED`, and no action is executed.
6. Runs still executing when the process stops are marked `FAILED` on the next boot and their cases released.

## Failure and retry handling

`orchestrator/agentRunner.ts` runs every agent with:
- input contract validation (on a violation it records the attempt and uses the fallback, with no retry);
- a per-attempt timeout with an `AbortSignal` (in-flight LLM calls are cancelled, and progress from an aborted attempt is dropped);
- output contract validation (malformed or incomplete output counts as a failed attempt);
- exponential backoff, `AGENT_RETRY_BASE_DELAY_MS × 2^(attempt−1)`;
- a conservative fallback once attempts run out, flagged `degraded: true` for downstream agents.

`orchestrator/faultInjection.ts` can make an agent throw, return malformed output or time out for N
attempts. It is used by tests and the UI's *Failure simulation* menu; agents contain no test hooks.

## Live execution streaming

1. `POST /api/cases/:id/runs` validates the request, creates the run and returns **202**. `Supervisor.beginRun` then executes the workflow in the background.
2. `RunRepository.appendTrace` writes each trace event, then publishes it on `RunEventBus`.
3. `GET /api/runs/:id/stream` (Server-Sent Events) subscribes, **replays** persisted events and pushes new ones. Events are de-duplicated by sequence number, `Last-Event-ID` resumes a dropped connection, a heartbeat is sent every 15 s, and the stream ends with `event: end` once the run stops executing.
4. The UI (`useRunStream`) projects events into live node state (`lib/runProgress.ts`). When an agent finishes it fetches that agent's structured output, so findings fill in progressively.

The database stays the source of truth, and the bus only carries notifications. With several API
instances, the bus would be backed by Redis pub/sub or Postgres `LISTEN/NOTIFY`.

## Autonomy policy

`autonomy/policy.ts` (`autonomy-policy/1.0.0`). In `HUMAN_APPROVAL_REQUIRED` mode nothing is
automated. In `EXCEPTION_ONLY` mode a recommendation executes automatically only if **every** guardrail passes:

| Id | Guardrail |
|---|---|
| G1 | Decision is APPROVE or REJECT, not REFER |
| G2 | No degraded agents |
| G3 | Confidence ≥ `AUTO_EXECUTE_MIN_CONFIDENCE` (default 0.85) |
| G4 | No exceptions raised by the Recommendation agent |
| G5 | Automatic rejection only for hard stops |
| G6 | Automatic approval never for HIGH or PROHIBITED risk |

The pass/fail result of every guardrail is stored with the run and shown in the trace.

**Human review:** the reviewer's name is required. A justification (≥ 10 characters) is required
when the reviewer overrides the AI or decides a referred case. Whether the human agreed with the AI
is recorded.

## Action execution

`actions/actionExecutor.ts` is the only writer of business outcomes. It runs in a single
transaction and:
- requires an explicit authorisation: `{ type: 'AUTONOMY_POLICY', policyVersion }` or `{ type: 'HUMAN', reviewer }`;
- is idempotent: `UNIQUE(case_id)` on `actions`, plus a check that the case is not already final;
- records the action, updates the case status and appends an `ACTION_EXECUTED` trace event;
- runs side-effect handlers (stubs here) only **after** the action is durably recorded.

## Audit and explainability data

| Table | Content |
|---|---|
| `agent_audit` | One row per agent **attempt**, including failures and fallbacks: SHA-256 of the canonical input, output, error, timestamps, duration |
| `trace_events` | Ordered orchestration log: hand-offs, agent narration, attempts, state transitions, policy evaluation, reviews, actions |
| `agent_results` | The final result each agent handed downstream |
| `workflow_runs` | Mode, status, recommendation with its basis, policy evaluation |
| `actions` | Action, authorisation type, authoriser and justification |
| `human_reviews` | Reviewer, decision, agreement with the AI, comment |

Input hashes use canonical JSON (sorted keys). Identical inputs always hash the same, so you can
confirm that retries reused the same input and replay any agent deterministically.

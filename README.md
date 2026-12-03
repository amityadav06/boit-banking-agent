# Multi-Agent Onboarding Case Reviewer

A full-stack TypeScript application in which four specialised AI agents review a **synthetic**
banking onboarding case under a supervisor. They produce an explainable recommendation:
**Approve**, **Reject** or **Refer for manual review**. A versioned autonomy policy then decides
whether the recommendation runs automatically or goes to a person. You can watch the agents work
live in the UI.

> **Synthetic data only.** All names, IDs (`SYN-*`), postcodes (`ZZ*`) and e-mail domains
> (`*.example.test`) are invented. The API rejects any case without `"synthetic": true`.

**Stack:** React + Vite · Node + Express · TypeScript (strict) · SQLite (better-sqlite3) · zod · vitest

**More detail:** [Architecture and design](docs/ARCHITECTURE.md) · [REST API](docs/API.md) · [Build plan](docs/PLAN.md) · [Sample data](sample-data/README.md)

---

## Quick start

Requires Node.js ≥ 20. No external services are needed: SQLite is embedded and the default LLM is an offline mock.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

Open http://localhost:5173 for the landing page, which explains the agents. **Launch the case reviewer**
takes you to the reviewer at http://localhost:5173/app. The API runs on :4000. Six synthetic cases are seeded on first start.
To restore them later, use **Reset demo data** in the UI or run `npm run db:seed`.

| Command | Purpose |
|---|---|
| `npm run dev` | API and web app with hot reload |
| `npm test` | All tests (backend and frontend) |
| `npm run typecheck` | Strict `tsc` for both workspaces |
| `npm run build` | Production build |
| `npm start` | Run the production build (API + frontend on one port) |

**Try it:**
1. **CASE-1001**, *exception only* mode → **Run agent review**. The three specialists work in parallel, then the case is auto-approved by the policy.
2. **CASE-1006**, *human approval* mode. The agents recommend Approve at 77% confidence; you make the decision in the review panel.
3. **CASE-1005** with the failure simulation *Risk agent unavailable*. Retries fail (red), a fallback is used, the case is referred, and nothing is executed.

To use a real LLM, set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`. The LLM only writes
explanations, so decisions are identical with any provider.

## Deploy (Render, one service)

The API serves the built React app in production, so the whole app deploys as **one web
service** with one URL and no CORS setup. [`render.yaml`](render.yaml) is a Render Blueprint.

1. In the Render dashboard choose **New → Blueprint** and select this repository (or open
   `https://dashboard.render.com/blueprint/new?repo=https://github.com/amityadav06/boit-banking-agent`).
2. Click **Apply**. Render runs `npm ci --include=dev && npm run build`, then `npm start`, and
   checks `/api/health`.
3. Open the service URL: the landing page is at `/` and the reviewer at `/app`.

On the free plan the service sleeps after 15 idle minutes (the first request then takes about
30 s) and has no persistent disk, so the database is re-seeded with the six synthetic cases on
each restart. Add a Render disk and point `DATABASE_PATH` at it to keep data. To use a real
LLM, add `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in the service's environment settings.

---

## Architecture

```
React UI ──REST + SSE──► Express API
                           ├─ Supervisor ─► Agent runner ─► 4 agents   (rules decide · LLM explains)
                           ├─ Autonomy policy ─► Action executor        (the only side effects)
                           └─ SQLite: cases · runs · per-attempt audit · trace · actions · reviews
```

- **Rules decide, the LLM explains.** Each agent's outcome comes from deterministic, unit-tested rules. The LLM only phrases the explanation, and a template takes over if the LLM fails.
- **A recommendation is not an action.** Agents have no access to the database or the executor. Only `actionExecutor.ts` changes a case outcome, and only with an explicit authorisation (a policy version or a named human).
- **Typed contracts everywhere.** zod schemas validate HTTP bodies, every agent input and output, fallbacks, and DB reads. The frontend imports the same types.
- **Live and observable.** Runs execute in the background. Every hand-off, agent step, retry and policy check streams to the UI over Server-Sent Events.

## Agent responsibilities

| Agent | Goal | Fails safe to |
|---|---|---|
| **Document Completeness** | Work out the documents this applicant needs and whether each requirement is met by a valid, current, verified document | `INCOMPLETE` |
| **Identity Consistency** | Check the declared name, DOB, ID number and address against the identity evidence | `INCONSISTENT` |
| **Risk Indicator** | Score financial-crime risk from screening and profile indicators (sanctions, PEP, country, ownership…) | `HIGH` risk |
| **Recommendation** | Combine the three typed outputs into APPROVE / REJECT / REFER with a rule-by-rule basis | `REFER` |

Each agent has a stated goal, zod input and output schemas, and a conservative fallback, and it
narrates its progress. A confirmed sanctions match is a **hard stop** (REJECT). Any degraded agent,
missing document, identity problem or high risk leads to **REFER**. See the
[decision table](docs/ARCHITECTURE.md#recommendation-decision-table).

## Workflow and orchestration

A custom TypeScript **Supervisor** runs a declarative workflow graph. The three specialists run in
parallel, then hand their typed outputs to the Recommendation agent. Each hand-off passes only the
data that agent needs. A run follows an explicit state machine
(`PENDING → ANALYSING → RECOMMENDING → AWAITING_HUMAN_REVIEW | COMPLETED`, or `FAILED`) and ends
under defined conditions. Every agent attempt has a timeout, contract validation, bounded retries
with backoff, and a fallback.
Details: [workflow, termination, retries, streaming](docs/ARCHITECTURE.md#workflow-hand-offs-and-state).

**Autonomy modes**
| Mode | Behaviour |
|---|---|
| Human approval required | Every recommendation waits for a named reviewer |
| Human review on exception only | Executes automatically only when all six policy guardrails pass (no referral, no degraded agent, confidence ≥ 0.85, no exceptions, auto-reject only on a hard stop, no auto-approve for high risk). Otherwise it goes to a human. |

**Auditability:** every agent attempt writes an audit row (SHA-256 input hash, output, error,
timestamps). The full trace, policy evaluation, actions (with who or what authorised them) and
human reviews are all stored and shown in the UI.

## Assumptions
- Sanctions, PEP and adverse-media screening results, and document verification status, come from upstream systems as case attributes.
- Document freshness and ID expiry are judged against the case's `submittedDate`, which keeps results reproducible.
- APPROVED and REJECTED are final. Starting a new run on a case awaiting review supersedes the pending run.
- Thresholds and weights are illustrative; in practice compliance would own them.

## Completed functionality
- Three ways to add a synthetic case: a **guided form** (pre-filled with a generated synthetic applicant, with server validation errors shown on the matching fields), **start from a bundled sample**, or **upload / paste JSON**. Samples and uploads load into the form for review before the case is created.
- Cases cover profile, identity, address, employment, company and beneficial owners, documents and risk indicators. Pick any case from the list to review it
- Four specialised agents, a supervisor, typed hand-offs, a state machine, parallel execution
- Recommendation with confidence, hard stop, rule basis and narrative explanation
- **Landing page** at `/` explaining the agents, orchestration, live trace, autonomy policy and safeguards, with animated SVG diagrams, sticky stacking agent cards and a real screenshot (no image or animation libraries; honours reduced motion)
- **Live UI:** agent workflow board, streaming execution trace, findings that fill in progressively, audit log
- Retries, timeouts, contract validation, fallbacks, failure simulation, restart recovery
- Two autonomy modes, a versioned policy, human review with justification rules, idempotent actions
- 69 automated tests (45 backend, 24 frontend), strict TypeScript with no `any`

## Known limitations
- No authentication. The reviewer name is free text.
- Runs execute in-process. They are failed (not resumed) after a restart, and the event bus is single-instance.
- SQLite with a single API instance. On Render's free plan the data resets on restart (no persistent disk).
- Rules, thresholds and the document checklist are illustrative, not regulatory guidance.
- Frontend tests cover the progress logic, the rich-text renderer, the case-draft helpers, the calendar maths and routing; there are no component or end-to-end tests.

## Security considerations
- Synthetic-only enforcement in the schema and UI. Agents receive only the fields their hand-off selects.
- The LLM receives outcome codes and non-PII facts only (a test enforces this). Its prompt forbids changing the outcome.
- Config is validated at start-up. Secrets live only in `.env` (git-ignored); `.env.example` contains no keys.
- `helmet` security headers, a CORS allow-list, a 256 KB body limit, zod validation of every body, parameterised SQL, and no internal error details returned to clients.
- Request logs record method, URL and status only, never case payloads.
- Append-only audit tables. Actions are transactional and limited to one per case (`UNIQUE`).

## Productionisation
- **Access:** SSO/OIDC, role-based permissions, four-eyes approval for overrides, and the authenticated identity on every review and action.
- **Durable orchestration:** a job queue or workflow engine (BullMQ, Temporal or Step Functions) so runs can resume, plus a shared event bus (Redis or Postgres `NOTIFY`).
- **Data:** PostgreSQL, encryption at rest and field-level encryption for PII, retention policies, write-once (WORM) audit storage.
- **Integrations:** real screening, identity verification (IDV) and company-registry adapters behind typed contracts with circuit breakers.
- **Operations:** OpenTelemetry tracing per `runId`, metrics (retry and fallback rates, automation rate, override rate), alerting; CI with lint, typecheck, tests and dependency scanning; containers and infrastructure as code.
- **LLM governance:** a prompt and version registry, evaluation sets, a PII-redaction gateway, cost and latency budgets.

## Increasing autonomy safely
Autonomy is granted in one versioned file (`autonomy/policy.ts`), so each increase is a reviewable change.
1. **Shadow:** run with human approval and measure how often reviewers agree with the AI (already recorded).
2. **Narrow:** enable exception-only mode for the safest segment (e.g. low-risk individuals, confidence ≥ 0.95).
3. **Expand on evidence:** widen the scope only while the override rate stays within tolerance; each change ships as a new policy version recorded on every run.
4. **Safety nets:** QA sampling of automated decisions, a kill switch, daily caps, and automatic fall-back to humans when fallback rates spike.
5. **Never automate:** discretionary rejections, sanctions disambiguation, or overriding a hard stop.

## AI tooling disclosure
Built with **Claude Code** (Anthropic, Claude Opus 5.5) as a pair-programming assistant. It
generated most of the code, tests and documentation from the requirements and the developer's `CLAUDE.md` rules.

**Decided by the developer** (in `CLAUDE.md`, before implementation): the stack and a custom
orchestrator; *rules decide, the LLM only explains*; *only `actionExecutor.ts` executes actions*;
a goal, zod schemas and fallback for every agent; an audit row for every agent run; the UI rules
(light theme, list/detail layout, status-coloured timeline, mode and recommendation always visible);
and, after reviewing the first version, that the UI must show agent work progressively rather than
as a single result.

**Proposed with the AI assistant and accepted by the developer:** DAG wave scheduling, the
`{ degraded, output }` envelope, policy guardrails G1-G6, SSE streaming with replay, agent
progress narration, `UNIQUE(case_id)` idempotency, and justification rules for referred cases.

> _Candidate: review and adjust this section so it accurately reflects your own contributions._

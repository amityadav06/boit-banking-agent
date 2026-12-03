# REST API

Base URL: `http://localhost:4000/api`. JSON in and out. Errors always use the shape
`{ "error": { "code": string, "message": string, "details"?: [{ "path", "message" }] } }`.

| Method | Path | Description | Success |
|---|---|---|---|
| GET | `/health` | Liveness and the LLM provider in use | 200 |
| GET | `/agents` | Agent goals, workflow graph, policy version | 200 |
| GET | `/samples` | The bundled synthetic sample cases (used by *Start from a sample*) | 200 |
| GET | `/cases` | Case summaries with the latest AI recommendation | 200 |
| POST | `/cases` | Create or upload a case (validated against `OnboardingCaseInputSchema`; `"synthetic": true` required) | 201 |
| GET | `/cases/:id` | Full case | 200 |
| GET | `/cases/:id/runs` | Run history, newest first | 200 |
| POST | `/cases/:id/runs` | Start a review: `{ autonomyMode, faults? }` → `{ run }` | **202** |
| GET | `/runs/:id` | `RunDetail`: run, agent results, audit, trace, actions, reviews | 200 |
| GET | `/runs/:id/stream` | Live trace as Server-Sent Events (see below) | 200 |
| POST | `/runs/:id/review` | Human decision: `{ reviewer, decision: APPROVE\|REJECT, comment }` | 200 |
| POST | `/admin/reset` | Re-seed the synthetic data (off in production unless `ALLOW_DEMO_RESET=true`) | 200 |

Common error statuses: `400` validation failed, `404` not found, `409` conflict (a run is already
executing, or the case is already decided).

## Starting a run

```http
POST /api/cases/{caseId}/runs
{ "autonomyMode": "EXCEPTION_ONLY",
  "faults": [{ "agent": "RISK_INDICATOR", "mode": "THROW", "failAttempts": 10 }] }
```

`autonomyMode` is `HUMAN_APPROVAL_REQUIRED` or `EXCEPTION_ONLY`. `faults` is optional and used for
demos and tests. `mode` is `THROW`, `INVALID_OUTPUT` or `TIMEOUT`; `failAttempts` is the number of
leading attempts that fail.

## Run stream (SSE)

```
GET /api/runs/{runId}/stream
Accept: text/event-stream
Last-Event-ID: 12        (optional, resumes after sequence 12)
```

```
id: 1
event: trace
data: {"seq":1,"type":"RUN_STARTED","agent":null,"message":"Review started …", …}

id: 7
event: trace
data: {"seq":7,"type":"AGENT_PROGRESS","agent":"RISK_INDICATOR","message":"2 risk factor(s) identified → score 25/100 (MEDIUM)", …}

: ping

event: end
data: {}
```

- Persisted events are replayed first, so a late subscriber still receives the complete trace.
- The stream closes after `RUN_COMPLETED`, `RUN_FAILED` or `HUMAN_REVIEW_REQUESTED`. A stream opened for a run that has already stopped replays its events and closes immediately.
- Event types: `RUN_STARTED`, `STATE_TRANSITION`, `HANDOFF`, `AGENT_STARTED`, `AGENT_PROGRESS`, `AGENT_ATTEMPT_FAILED`, `AGENT_SUCCEEDED`, `AGENT_FALLBACK`, `POLICY_EVALUATED`, `ACTION_EXECUTED`, `HUMAN_REVIEW_REQUESTED`, `HUMAN_REVIEW_RECORDED`, `RUN_COMPLETED`, `RUN_FAILED`.

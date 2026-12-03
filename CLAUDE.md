# Onboarding Reviewer

## Stack
React + Vite + TS (frontend), Node + Express + TS (backend), SQLite (better-sqlite3), zod, vitest.
Custom orchestrator. LLMProvider interface with mock default.

## Rules
- Strict TypeScript, no `any`.
- Every agent has: goal, zod input schema, zod output schema, and a failure fallback.
- Agents never execute actions. Only actionExecutor.ts does.
- Decisions come from rules. The LLM only writes explanations.
- Only synthetic data. No real names, IDs or banks.
- Every agent run writes an audit row (input hash, output, timestamp).

## Structure
backend/src/{agents,orchestrator,contracts,actions,db,llm,routes}
frontend/src/components/...

## UI rules
- Clean, light theme, one accent colour, system font.
- Layout: case list on the left, detail on the right.
- Show execution trace as a vertical timeline with status badges
  (green = done, amber = retried, red = failed).
- Always show the autonomy mode and the final recommendation at the top.
- Keep it to plain CSS or Tailwind. No heavy UI libraries.

## Working agreement
- The build plan and requirement checklist live in `docs/PLAN.md` — follow it step by step and tick items off.
- Commit after each completed step with a descriptive message.
- Run `npm test` and `npm run typecheck` before committing.

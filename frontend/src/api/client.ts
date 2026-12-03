import type {
  AgentsMeta,
  AutonomyMode,
  CaseSummary,
  FaultPlan,
  HumanDecision,
  OnboardingCase,
  OnboardingCaseInput,
  RunDetail,
  WorkflowRun,
} from '../types';

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api';

export const streamUrl = (runId: string): string => `${BASE}/runs/${runId}/stream`;

export interface ApiErrorDetail {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
  });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as ErrorBody | null)?.error;
    throw new ApiError(err?.message ?? `Request failed (${res.status})`, res.status, err?.code ?? 'UNKNOWN', err?.details ?? []);
  }
  return body as T;
}

const post = <T>(path: string, data: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(data) });

export const api = {
  listCases: () => request<CaseSummary[]>('/cases'),
  getCase: (id: string) => request<OnboardingCase>(`/cases/${id}`),
  createCase: (payload: unknown) => post<OnboardingCase>('/cases', payload),
  listRuns: (caseId: string) => request<WorkflowRun[]>(`/cases/${caseId}/runs`),
  /** Returns 202 immediately; follow progress with the run stream. */
  startRun: (caseId: string, autonomyMode: AutonomyMode, faults: FaultPlan[]) =>
    post<{ run: WorkflowRun }>(`/cases/${caseId}/runs`, { autonomyMode, faults }),
  getRun: (runId: string) => request<RunDetail>(`/runs/${runId}`),
  submitReview: (runId: string, review: { reviewer: string; decision: HumanDecision; comment: string }) =>
    post<RunDetail>(`/runs/${runId}/review`, review),
  listSamples: () => request<OnboardingCaseInput[]>('/samples'),
  agentsMeta: () => request<AgentsMeta>('/agents'),
  resetDemo: () => post<{ seeded: number }>('/admin/reset', {}),
};

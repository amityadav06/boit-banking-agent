import { useCallback, useState } from 'react';
import type { ApiErrorDetail } from '../api/client';
import { getIn, setIn } from '../lib/paths';
import type { OnboardingCaseInput } from '../types';

/** Draft state and field accessors shared by every form section. */
export interface CaseForm {
  draft: OnboardingCaseInput;
  get: (path: string) => unknown;
  set: (path: string, value: unknown) => void;
  update: (fn: (d: OnboardingCaseInput) => OnboardingCaseInput) => void;
  replace: (d: OnboardingCaseInput) => void;
  errors: Record<string, string>;
  setServerErrors: (details: ApiErrorDetail[]) => void;
  clearErrors: () => void;
}

/**
 * Form state for a case draft. Field errors come from the API's zod validation and are
 * keyed by the same dot paths the inputs use, so server rules are the single source of truth.
 */
export function useCaseForm(initial: () => OnboardingCaseInput): CaseForm {
  const [draft, setDraft] = useState<OnboardingCaseInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = useCallback((path: string, value: unknown) => {
    setDraft((d) => setIn(d, path, value));
    setErrors((e) => {
      if (!(path in e)) return e;
      const { [path]: _removed, ...rest } = e;
      return rest;
    });
  }, []);

  return {
    draft,
    get: (path) => getIn(draft, path),
    set,
    update: (fn) => setDraft((d) => fn(structuredClone(d))),
    replace: (d) => {
      setDraft(d);
      setErrors({});
    },
    errors,
    setServerErrors: (details) => setErrors(Object.fromEntries(details.map((d) => [d.path, d.message]))),
    clearErrors: () => setErrors({}),
  };
}

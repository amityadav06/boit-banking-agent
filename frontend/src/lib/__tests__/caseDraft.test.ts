import { OnboardingCaseInputSchema } from '@contracts';
import { describe, expect, it } from 'vitest';
import { getIn, setIn, stripEmpty } from '../paths';
import { copyAsNewCase, generateSyntheticCase, normalizeDraft } from '../syntheticCase';

/** Deterministic pseudo-random source so generated cases are reproducible. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

describe('dot paths', () => {
  const obj = { a: { b: [{ c: 1 }, { c: 2 }] } };

  it('reads nested values including array indexes', () => {
    expect(getIn(obj, 'a.b.1.c')).toBe(2);
    expect(getIn(obj, 'a.x.y')).toBeUndefined();
  });

  it('sets values immutably and creates missing objects', () => {
    const next = setIn(obj, 'a.b.0.c', 9);
    expect(getIn(next, 'a.b.0.c')).toBe(9);
    expect(obj.a.b[0]?.c).toBe(1);
    expect(Array.isArray(getIn(next, 'a.b'))).toBe(true);
    expect(getIn(setIn({}, 'x.y', true), 'x.y')).toBe(true);
  });

  it('strips empty strings recursively but keeps falsy values that matter', () => {
    expect(stripEmpty({ a: '', b: 0, c: false, d: { e: '', f: 'x' }, g: [{ h: '' }] })).toEqual({ b: 0, c: false, d: { f: 'x' }, g: [{}] });
  });
});

describe('synthetic case generator', () => {
  it.each([1, 2, 3, 42, 999])('generates a case that passes the API contract (seed %i)', (seed) => {
    const result = OnboardingCaseInputSchema.safeParse(stripEmpty(generateSyntheticCase(seeded(seed), new Date('2026-12-01'))));
    expect(result.success, JSON.stringify(result.error?.issues)).toBe(true);
  });

  it('uses only obviously synthetic identifiers', () => {
    const c = generateSyntheticCase(seeded(7));
    expect(c.synthetic).toBe(true);
    expect(c.identity.idNumber).toMatch(/^SYN-/);
    expect(c.address.postcode).toMatch(/^ZZ/);
    expect(c.customer.email).toMatch(/@example\.test$/);
  });

  it('copies a case under a new reference with re-keyed documents', () => {
    const source = generateSyntheticCase(seeded(3));
    const copy = copyAsNewCase(source, seeded(11));
    expect(copy.reference).not.toBe(source.reference);
    expect(copy.documents.every((d) => d.id.includes(copy.reference.slice(5)))).toBe(true);
    expect(copy.customer).toEqual(source.customer);
  });
});

describe('normalizeDraft', () => {
  it('keeps uploaded values and fills missing sections so the form can render', () => {
    const draft = normalizeDraft({ reference: 'CASE-7777', synthetic: true, customer: { fullName: 'Rowan Sampleby' } });
    expect(draft.reference).toBe('CASE-7777');
    expect(draft.customer.fullName).toBe('Rowan Sampleby');
    expect(draft.customer.email).toMatch(/@example\.test$/);
    expect(draft.documents).toEqual([]);
    expect(draft.address.postcode).toBeTruthy();
  });

  it('rejects anything that is not a single case object', () => {
    expect(() => normalizeDraft([])).toThrow(/single JSON object/);
    expect(() => normalizeDraft('text')).toThrow();
  });
});

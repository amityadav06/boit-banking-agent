export const normaliseName = (s: string): string => s.trim().toLowerCase().replace(/\s+/g, ' ');
export const normalisePostcode = (s: string): string => s.replace(/\s+/g, '').toUpperCase();

/** Classic Levenshtein edit distance (used for fuzzy name comparison). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    prev = curr;
  }
  return prev[b.length] ?? 0;
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** "PROOF_OF_ADDRESS" → "Proof of address". */
export const humanizeCode = (code: string): string => {
  const s = code.replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const plural = (n: number, word: string, pluralWord = `${word}s`): string => `${n} ${n === 1 ? word : pluralWord}`;

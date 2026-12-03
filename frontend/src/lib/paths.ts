/** Read a value by dot path, e.g. "documents.0.type". */
export function getIn(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((acc, key) => (acc !== null && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), obj);
}

/** Immutably set a value by dot path, creating intermediate objects as needed. */
export function setIn<T>(obj: T, path: string, value: unknown): T {
  const keys = path.split('.');
  const root = structuredClone(obj) as unknown as Record<string, unknown>;
  let cursor = root;
  for (const key of keys.slice(0, -1)) {
    const next = cursor[key];
    if (next === null || typeof next !== 'object') cursor[key] = {};
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1] ?? ''] = value;
  return root as unknown as T;
}

/**
 * Remove empty-string values recursively so optional fields left blank are omitted
 * (the API then reports any *required* field that is missing).
 */
export function stripEmpty<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripEmpty) as unknown as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== '' && v !== undefined)
        .map(([k, v]) => [k, stripEmpty(v)]),
    ) as T;
  }
  return value;
}

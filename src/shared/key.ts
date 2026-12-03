/**
 * Deterministic serialisation used for cache keys: object keys are sorted,
 * so `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` produce the same key.
 */
export function stableKey(value: unknown): string {
  return JSON.stringify(value, (_key, val: unknown) => {
    if (val instanceof Map) return { __map: [...val.entries()] };
    if (val instanceof Set) return { __set: [...val.values()] };
    if (typeof val === 'bigint') return { __bigint: val.toString() };
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      return Object.fromEntries(Object.entries(val).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    }
    return val;
  }) ?? 'undefined';
}

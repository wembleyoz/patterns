/**
 * Deterministyczna serializacja do kluczy cache. Klucze obiektów są sortowane,
 * więc `{ a: 1, b: 2 }` i `{ b: 2, a: 1 }` dają ten sam klucz.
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

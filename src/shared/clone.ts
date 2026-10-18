/**
 * Głęboka kopia, która w odróżnieniu od `structuredClone` zachowuje prototypy:
 * sklonowana instancja klasy nadal jest `instanceof` tej klasy. Obsługuje cykle,
 * tablice, Map, Set, Date, RegExp i tablice typowane. Funkcje są kopiowane przez
 * referencję.
 *
 * Ograniczenie: pól `#private` nie skopiuje żadne ogólne klonowanie. Klasy, które
 * ich używają, powinny same implementować `clone()`.
 */
export function deepClone<T>(value: T): T {
  return cloneValue(value, new WeakMap());
}

function cloneValue<T>(value: T, seen: WeakMap<object, unknown>): T {
  if (value === null || typeof value !== 'object') return value;

  const cached = seen.get(value);
  if (cached !== undefined) return cached as T;

  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (value instanceof RegExp) return new RegExp(value.source, value.flags) as T;
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return structuredClone(value);

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    for (const [k, v] of value) copy.set(cloneValue(k, seen), cloneValue(v, seen));
    return copy as T;
  }

  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    for (const v of value) copy.add(cloneValue(v, seen));
    return copy as T;
  }

  const copy: object = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, copy);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if ('value' in descriptor) descriptor.value = cloneValue(descriptor.value, seen);
    Object.defineProperty(copy, key, descriptor);
  }
  return copy as T;
}

/**
 * Iterator: przechodzenie kolekcji bez ujawniania, jak jest przechowywana.
 * JavaScript ma ten protokół wbudowany (`Symbol.iterator`), więc moduł dodaje to,
 * czego protokołowi brakuje: leniwe, łańcuchowe operacje na dowolnej kolekcji
 * iterowalnej (tablicach, Set, Map, generatorach, własnych kolekcjach, np.
 * `TreeNode` z `composite`).
 *
 * Ponowne przejście `Iter` czyta źródło od nowa. Jednorazowe źródło (obiekt
 * generatora) da się więc przejść tylko raz.
 */

export class Iter<T> implements Iterable<T> {
  readonly #source: Iterable<T>;

  constructor(source: Iterable<T>) {
    this.#source = source;
  }

  [Symbol.iterator](): Iterator<T> {
    return this.#source[Symbol.iterator]();
  }

  // ── operacje leniwe ────────────────────────────────────────────────────

  map<U>(fn: (value: T, index: number) => U): Iter<U> {
    return this.#derive(function* (source) {
      let i = 0;
      for (const value of source) yield fn(value, i++);
    });
  }

  filter<S extends T>(predicate: (value: T, index: number) => value is S): Iter<S>;
  filter(predicate: (value: T, index: number) => boolean): Iter<T>;
  filter(predicate: (value: T, index: number) => boolean): Iter<T> {
    return this.#derive(function* (source) {
      let i = 0;
      for (const value of source) if (predicate(value, i++)) yield value;
    });
  }

  flatMap<U>(fn: (value: T, index: number) => Iterable<U>): Iter<U> {
    return this.#derive(function* (source) {
      let i = 0;
      for (const value of source) yield* fn(value, i++);
    });
  }

  take(count: number): Iter<T> {
    return this.#derive(function* (source) {
      if (count <= 0) return;
      let i = 0;
      for (const value of source) {
        yield value;
        if (++i >= count) return;
      }
    });
  }

  skip(count: number): Iter<T> {
    return this.#derive(function* (source) {
      let i = 0;
      for (const value of source) if (i++ >= count) yield value;
    });
  }

  takeWhile(predicate: (value: T) => boolean): Iter<T> {
    return this.#derive(function* (source) {
      for (const value of source) {
        if (!predicate(value)) return;
        yield value;
      }
    });
  }

  /** Grupuje wartości w tablice po `size` elementów (ostatnia może być krótsza). */
  chunk(size: number): Iter<T[]> {
    if (!(size >= 1)) throw new RangeError('Chunk size must be at least 1');
    return this.#derive(function* (source) {
      let chunk: T[] = [];
      for (const value of source) {
        chunk.push(value);
        if (chunk.length === size) {
          yield chunk;
          chunk = [];
        }
      }
      if (chunk.length > 0) yield chunk;
    });
  }

  enumerate(): Iter<[index: number, value: T]> {
    return this.map((value, index) => [index, value]);
  }

  /** Łączy wartości w pary z `other`. Kończy się wraz z krótszą z kolekcji. */
  zip<U>(other: Iterable<U>): Iter<[T, U]> {
    return this.#derive(function* (source) {
      const right = other[Symbol.iterator]();
      for (const value of source) {
        const next = right.next();
        if (next.done) return;
        yield [value, next.value];
      }
    });
  }

  // ── operacje końcowe ───────────────────────────────────────────────────

  toArray(): T[] {
    return [...this];
  }

  forEach(fn: (value: T, index: number) => void): void {
    let i = 0;
    for (const value of this) fn(value, i++);
  }

  reduce<R>(fn: (accumulator: R, value: T, index: number) => R, initial: R): R {
    let accumulator = initial;
    let i = 0;
    for (const value of this) accumulator = fn(accumulator, value, i++);
    return accumulator;
  }

  find(predicate: (value: T) => boolean): T | undefined {
    for (const value of this) if (predicate(value)) return value;
    return undefined;
  }

  first(): T | undefined {
    for (const value of this) return value;
    return undefined;
  }

  some(predicate: (value: T) => boolean): boolean {
    for (const value of this) if (predicate(value)) return true;
    return false;
  }

  every(predicate: (value: T) => boolean): boolean {
    for (const value of this) if (!predicate(value)) return false;
    return true;
  }

  count(): number {
    let n = 0;
    for (const _ of this) n++;
    return n;
  }

  #derive<U>(generate: (source: Iterable<T>) => Generator<U>): Iter<U> {
    const source = this.#source;
    return new Iter({ [Symbol.iterator]: () => generate(source) });
  }
}

/** Opakowuje dowolną kolekcję: `iter(map.values()).filter(...).toArray()`. */
export function iter<T>(source: Iterable<T>): Iter<T> {
  return new Iter(source);
}

/** Liczby od `start` (włącznie) do `end` (bez niego). `range(3)` → 0, 1, 2. */
export function range(start: number, end?: number, step = 1): Iter<number> {
  if (end === undefined) [start, end] = [0, start];
  if (step === 0) throw new RangeError('Step must not be 0');
  const from = start;
  const to = end;
  return new Iter({
    *[Symbol.iterator]() {
      for (let n = from; step > 0 ? n < to : n > to; n += step) yield n;
    },
  });
}

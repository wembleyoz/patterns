/**
 * Observer: a subscription mechanism where many objects are notified when the object
 * they observe changes or emits an event.
 *
 * - {@link Subject}: one stream of values (`notify(value)`).
 * - {@link ObservableValue}: a value that notifies when it changes.
 * - {@link computed}: a read-only value derived from other values, kept up to date.
 * - {@link TypedEmitter}: named events with typed payloads.
 */
import type { EventMap, PayloadArgs, Unsubscribe } from '../shared/types.js';

export type { EventMap, PayloadArgs, Unsubscribe };

export type Listener<T> = (value: T) => void;

/** Classic object-style observer. */
export interface Observer<T> {
  update(value: T): void;
}

/**
 * Calls each listener; if any throw, the remaining ones still run and the errors
 * are rethrown together afterwards.
 */
function dispatch<T>(listeners: Iterable<Listener<T>>, value: T): void {
  const errors: unknown[] = [];
  for (const listener of [...listeners]) {
    try {
      listener(value);
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Multiple observers failed');
}

export class Subject<T> {
  readonly #listeners = new Map<Listener<T> | Observer<T>, Listener<T>>();

  /** Accepts a function or an `Observer`. Subscribing the same one twice is a no-op. */
  subscribe(observer: Listener<T> | Observer<T>): Unsubscribe {
    if (!this.#listeners.has(observer)) {
      this.#listeners.set(observer, typeof observer === 'function' ? observer : (value) => observer.update(value));
    }
    return () => this.unsubscribe(observer);
  }

  unsubscribe(observer: Listener<T> | Observer<T>): boolean {
    return this.#listeners.delete(observer);
  }

  notify(value: T): void {
    dispatch(this.#listeners.values(), value);
  }

  get observerCount(): number {
    return this.#listeners.size;
  }

  clear(): void {
    this.#listeners.clear();
  }
}

/** Holds a value and notifies subscribers whenever it changes. */
export class ObservableValue<T> extends Subject<T> {
  #value: T;
  readonly #equals: (a: T, b: T) => boolean;

  constructor(initial: T, equals: (a: T, b: T) => boolean = Object.is) {
    super();
    this.#value = initial;
    this.#equals = equals;
  }

  get value(): T {
    return this.#value;
  }

  set value(next: T) {
    if (this.#equals(this.#value, next)) return;
    this.#value = next;
    this.notify(next);
  }

  modify(fn: (current: T) => T): void {
    this.value = fn(this.#value);
  }

  /** Like `subscribe`, but immediately calls the listener with the current value. */
  watch(listener: Listener<T>): Unsubscribe {
    const unsubscribe = this.subscribe(listener);
    listener(this.#value);
    return unsubscribe;
  }
}

/** Anything with a current value that can be subscribed to (`ObservableValue`, `ComputedValue`). */
export interface ReadableValue<T> {
  readonly value: T;
  subscribe(listener: Listener<T>): Unsubscribe;
}

/** Maps a tuple of sources to the tuple of their values. */
export type SourceValues<S extends readonly ReadableValue<unknown>[]> = {
  [K in keyof S]: S[K] extends ReadableValue<infer V> ? V : never;
};

/**
 * A read-only value derived from other observable values. It recomputes whenever
 * a source changes and notifies its own subscribers only when the result
 * actually changes. Call `dispose()` to detach it from its sources.
 *
 * Updates are pushed synchronously, so in a diamond (two computed values sharing
 * a source, combined by a third) the last one may recompute more than once.
 */
export class ComputedValue<T> extends Subject<T> {
  #value: T;
  readonly #stops: Unsubscribe[];

  constructor(sources: readonly ReadableValue<unknown>[], compute: () => T, equals: (a: T, b: T) => boolean = Object.is) {
    super();
    this.#value = compute();
    this.#stops = sources.map((source) =>
      source.subscribe(() => {
        const next = compute();
        if (equals(this.#value, next)) return;
        this.#value = next;
        this.notify(next);
      }),
    );
  }

  get value(): T {
    return this.#value;
  }

  /** Like `subscribe`, but immediately calls the listener with the current value. */
  watch(listener: Listener<T>): Unsubscribe {
    const unsubscribe = this.subscribe(listener);
    listener(this.#value);
    return unsubscribe;
  }

  /** Stops following the sources and drops all subscribers. */
  dispose(): void {
    for (const stop of this.#stops.splice(0)) stop();
    this.clear();
  }
}

/**
 * Derives a value from other observable values:
 * `computed([price, qty], (p, q) => p * q)`.
 */
export function computed<const S extends readonly ReadableValue<unknown>[], T>(
  sources: S,
  compute: (...values: SourceValues<S>) => T,
  equals?: (a: T, b: T) => boolean,
): ComputedValue<T> {
  return new ComputedValue(sources, () => compute(...(sources.map((source) => source.value) as SourceValues<S>)), equals);
}

/** Event emitter with a compile-time map of event names to payload types. */
export class TypedEmitter<E extends EventMap> {
  readonly #listeners = new Map<keyof E, Set<Listener<never>>>();

  on<K extends keyof E>(event: K, listener: Listener<E[K]>): Unsubscribe {
    let set = this.#listeners.get(event);
    if (!set) this.#listeners.set(event, (set = new Set()));
    set.add(listener);
    return () => this.off(event, listener);
  }

  /** Listens for the next emission only. Cancel it with the returned function (not `off`). */
  once<K extends keyof E>(event: K, listener: Listener<E[K]>): Unsubscribe {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      listener(payload);
    });
    return unsubscribe;
  }

  off<K extends keyof E>(event: K, listener: Listener<E[K]>): boolean {
    const set = this.#listeners.get(event);
    const removed = set?.delete(listener) ?? false;
    if (set?.size === 0) this.#listeners.delete(event);
    return removed;
  }

  emit<K extends keyof E>(event: K, ...payload: PayloadArgs<E, K>): void {
    const set = this.#listeners.get(event);
    if (set) dispatch(set as Set<Listener<unknown>>, payload[0]);
  }

  listenerCount(event?: keyof E): number {
    if (event !== undefined) return this.#listeners.get(event)?.size ?? 0;
    let total = 0;
    for (const set of this.#listeners.values()) total += set.size;
    return total;
  }

  clear(event?: keyof E): void {
    if (event === undefined) this.#listeners.clear();
    else this.#listeners.delete(event);
  }
}

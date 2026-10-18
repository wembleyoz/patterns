/**
 * Observer (obserwator): mechanizm subskrypcji. Wiele obiektów dostaje
 * powiadomienie, gdy obserwowany obiekt się zmieni albo wyemituje zdarzenie.
 *
 * - {@link Subject}: jeden strumień wartości (`notify(value)`).
 * - {@link ObservableValue}: wartość, która powiadamia o zmianie.
 * - {@link TypedEmitter}: nazwane zdarzenia z typowanymi danymi.
 */
import type { EventMap, PayloadArgs, Unsubscribe } from '../shared/types.js';

export type { EventMap, PayloadArgs, Unsubscribe };

export type Listener<T> = (value: T) => void;

/** Klasyczny obserwator w formie obiektu. */
export interface Observer<T> {
  update(value: T): void;
}

/**
 * Wywołuje każdego słuchacza. Jeśli któryś rzuci błąd, pozostali i tak zostaną
 * wywołani, a błędy są rzucane razem na końcu.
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

  /** Przyjmuje funkcję albo `Observer`. Ponowna subskrypcja tego samego nic nie zmienia. */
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

/** Przechowuje wartość i powiadamia subskrybentów przy każdej zmianie. */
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

  /** Jak `subscribe`, ale od razu wywołuje słuchacza z bieżącą wartością. */
  watch(listener: Listener<T>): Unsubscribe {
    const unsubscribe = this.subscribe(listener);
    listener(this.#value);
    return unsubscribe;
  }
}

/** Emiter zdarzeń z mapą nazw zdarzeń na typy danych sprawdzaną przy kompilacji. */
export class TypedEmitter<E extends EventMap> {
  readonly #listeners = new Map<keyof E, Set<Listener<never>>>();

  on<K extends keyof E>(event: K, listener: Listener<E[K]>): Unsubscribe {
    let set = this.#listeners.get(event);
    if (!set) this.#listeners.set(event, (set = new Set()));
    set.add(listener);
    return () => this.off(event, listener);
  }

  /** Nasłuchuje tylko najbliższego zdarzenia. Anuluj zwróconą funkcją (nie przez `off`). */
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

/**
 * Strategy (strategia): rodzina wymiennych algorytmów, każdy w osobnej funkcji.
 * Kontekst przełącza się między nimi w trakcie działania (trasa samochodem,
 * pieszo, komunikacją).
 */
import type { AnyFunction } from '../shared/types.js';

/**
 * Przechowuje nazwane strategie i deleguje do wybranej.
 *
 * ```ts
 * const route = new StrategyContext({ car, walking, transit }, 'car');
 * route.execute(a, b);
 * route.use('walking').execute(a, b);
 * ```
 */
export class StrategyContext<K extends string, F extends AnyFunction> {
  readonly #strategies: Map<K, F>;
  #current: K;

  constructor(strategies: Record<K, F>, initial: NoInfer<K>) {
    this.#strategies = new Map(Object.entries(strategies) as [K, F][]);
    if (!this.#strategies.has(initial)) throw new Error(`Unknown strategy "${initial}"`);
    this.#current = initial;
  }

  /** Nazwa wybranej strategii. */
  get current(): K {
    return this.#current;
  }

  /** Funkcja wybranej strategii. */
  get strategy(): F {
    return this.#strategies.get(this.#current)!;
  }

  use(key: K): this {
    if (!this.#strategies.has(key)) throw new Error(`Unknown strategy "${key}"`);
    this.#current = key;
    return this;
  }

  /** Podmienia implementację zarejestrowaną pod `key`. */
  set(key: K, strategy: F): this {
    this.#strategies.set(key, strategy);
    return this;
  }

  get(key: K): F {
    const strategy = this.#strategies.get(key);
    if (!strategy) throw new Error(`Unknown strategy "${key}"`);
    return strategy;
  }

  keys(): K[] {
    return [...this.#strategies.keys()];
  }

  execute(...args: Parameters<F>): ReturnType<F> {
    return this.strategy(...args) as ReturnType<F>;
  }

  /** Jednorazowo wywołuje wskazaną strategię bez zmiany wyboru. */
  executeWith(key: K, ...args: Parameters<F>): ReturnType<F> {
    return this.get(key)(...args) as ReturnType<F>;
  }
}

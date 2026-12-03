/**
 * Strategy: define a family of interchangeable algorithms, keep each one
 * separate, and let the context switch between them at runtime
 * (route by car / on foot / public transport).
 */
import type { AnyFunction } from '../shared/types.js';

/**
 * Holds named strategies and delegates to the selected one.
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

  /** Name of the selected strategy. */
  get current(): K {
    return this.#current;
  }

  /** The selected strategy function. */
  get strategy(): F {
    return this.#strategies.get(this.#current)!;
  }

  use(key: K): this {
    if (!this.#strategies.has(key)) throw new Error(`Unknown strategy "${key}"`);
    this.#current = key;
    return this;
  }

  /** Replaces the implementation registered under `key`. */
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

  /** Runs a specific strategy once without changing the selection. */
  executeWith(key: K, ...args: Parameters<F>): ReturnType<F> {
    return this.get(key)(...args) as ReturnType<F>;
  }
}

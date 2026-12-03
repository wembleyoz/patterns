/**
 * Flyweight: fit more objects into memory by sharing the heavy, immutable part
 * of their state (intrinsic state) instead of storing it in every object.
 * The per-object part (extrinsic state) stays with the client.
 */
import { stableKey } from '../shared/key.js';

export class FlyweightFactory<State, Flyweight> {
  readonly #cache = new Map<string, Flyweight>();
  readonly #create: (state: State) => Flyweight;
  readonly #keyOf: (state: State) => string;

  /**
   * @param create builds a flyweight for an intrinsic state not seen before.
   * @param keyOf identifies equal states; defaults to a stable JSON key.
   */
  constructor(create: (state: State) => Flyweight, keyOf: (state: State) => string = stableKey) {
    this.#create = create;
    this.#keyOf = keyOf;
  }

  /** Returns the shared flyweight for `state`, creating it on first request. */
  get(state: State): Flyweight {
    const key = this.#keyOf(state);
    let flyweight = this.#cache.get(key);
    if (flyweight === undefined) {
      flyweight = this.#create(state);
      this.#cache.set(key, flyweight);
    }
    return flyweight;
  }

  has(state: State): boolean {
    return this.#cache.has(this.#keyOf(state));
  }

  /** Number of distinct flyweights created so far. */
  get size(): number {
    return this.#cache.size;
  }

  clear(): void {
    this.#cache.clear();
  }
}

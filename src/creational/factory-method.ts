/**
 * Factory Method: creation is delegated to a dedicated method or factory, so the
 * code that *uses* products depends only on their common interface.
 *
 * Two flavours:
 * - {@link Creator}: the classic inheritance form; subclasses override `factoryMethod`.
 * - {@link FactoryRegistry}: products are picked at runtime by key (config, user input…).
 */

export type Factory<T, A extends unknown[] = []> = (...args: A) => T;

/**
 * Base class for the classic form. Put shared business logic that works on `T`
 * in the subclass-agnostic part and let each subclass decide which `T` to build.
 */
export abstract class Creator<T, A extends unknown[] = []> {
  protected abstract factoryMethod(...args: A): T;

  create(...args: A): T {
    return this.factoryMethod(...args);
  }
}

/** Registry of factories selected by key. */
export class FactoryRegistry<K extends PropertyKey, T, A extends unknown[] = []> {
  readonly #factories = new Map<K, Factory<T, A>>();

  constructor(factories?: Iterable<readonly [K, Factory<T, A>]>) {
    for (const [key, factory] of factories ?? []) this.register(key, factory);
  }

  /** Registers a factory. Throws if the key is taken, unless `override` is set. */
  register(key: K, factory: Factory<T, A>, { override = false } = {}): this {
    if (!override && this.#factories.has(key)) {
      throw new Error(`Factory "${String(key)}" is already registered`);
    }
    this.#factories.set(key, factory);
    return this;
  }

  unregister(key: K): boolean {
    return this.#factories.delete(key);
  }

  has(key: K): boolean {
    return this.#factories.has(key);
  }

  keys(): K[] {
    return [...this.#factories.keys()];
  }

  create(key: K, ...args: A): T {
    const factory = this.#factories.get(key);
    if (!factory) throw new Error(`No factory registered for "${String(key)}"`);
    return factory(...args);
  }
}

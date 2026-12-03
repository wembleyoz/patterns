/**
 * Abstract Factory: produce *families* of related objects (e.g. a Windows button
 * and a Windows checkbox) without naming their concrete classes, and guarantee that
 * products from one family are never mixed with another.
 */

/** One creator per product of the family `F` (`{ button: Button; checkbox: Checkbox }`). */
export type ProductFactories<F> = { readonly [K in keyof F]: () => F[K] };

export interface AbstractFactory<F> {
  create<K extends keyof F>(product: K): F[K];
}

/** Turns a set of product creators into a factory for one family. */
export function defineFactory<F>(factories: ProductFactories<F>): AbstractFactory<F> {
  return {
    create: (product) => factories[product](),
  };
}

/**
 * Holds every variant (family) of the same product set and hands out the factory
 * for the selected one: `provider.get('mac').create('button')`.
 */
export class FactoryProvider<V extends string, F> {
  readonly #families: Record<V, ProductFactories<F>>;
  readonly #cache = new Map<V, AbstractFactory<F>>();

  constructor(families: Record<V, ProductFactories<F>>) {
    this.#families = families;
  }

  variants(): V[] {
    return Object.keys(this.#families) as V[];
  }

  get(variant: V): AbstractFactory<F> {
    let factory = this.#cache.get(variant);
    if (!factory) {
      const family = this.#families[variant];
      if (!family) throw new Error(`Unknown product family "${variant}"`);
      factory = defineFactory(family);
      this.#cache.set(variant, factory);
    }
    return factory;
  }
}

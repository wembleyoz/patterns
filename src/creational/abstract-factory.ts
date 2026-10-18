/**
 * Abstract Factory (fabryka abstrakcyjna): tworzy *rodziny* powiązanych obiektów
 * (np. przycisk i pole wyboru w stylu Windows) bez wskazywania konkretnych klas
 * i gwarantuje, że produkty z różnych rodzin się nie wymieszają.
 */

/** Po jednym kreatorze na każdy produkt rodziny `F` (`{ button: Button; checkbox: Checkbox }`). */
export type ProductFactories<F> = { readonly [K in keyof F]: () => F[K] };

export interface AbstractFactory<F> {
  create<K extends keyof F>(product: K): F[K];
}

/** Zamienia komplet kreatorów produktów w fabrykę jednej rodziny. */
export function defineFactory<F>(factories: ProductFactories<F>): AbstractFactory<F> {
  return {
    create: (product) => factories[product](),
  };
}

/**
 * Przechowuje wszystkie warianty (rodziny) tego samego zestawu produktów i wydaje
 * fabrykę wybranego wariantu: `provider.get('mac').create('button')`.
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

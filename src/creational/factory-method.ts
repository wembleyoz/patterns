/**
 * Factory Method (metoda wytwórcza): tworzenie obiektów jest przeniesione do
 * osobnej metody lub fabryki, więc kod, który *używa* produktów, zależy tylko od
 * ich wspólnego interfejsu.
 *
 * Dwa warianty:
 * - {@link Creator}: klasyczna forma z dziedziczeniem, podklasy nadpisują `factoryMethod`.
 * - {@link FactoryRegistry}: produkt wybierany w trakcie działania po kluczu
 *   (konfiguracja, dane od użytkownika…).
 */

export type Factory<T, A extends unknown[] = []> = (...args: A) => T;

/**
 * Klasa bazowa formy klasycznej. Wspólną logikę biznesową działającą na `T` umieść
 * w klasie bazowej, a decyzję, które `T` zbudować, zostaw podklasom.
 */
export abstract class Creator<T, A extends unknown[] = []> {
  protected abstract factoryMethod(...args: A): T;

  create(...args: A): T {
    return this.factoryMethod(...args);
  }
}

/** Rejestr fabryk wybieranych po kluczu. */
export class FactoryRegistry<K extends PropertyKey, T, A extends unknown[] = []> {
  readonly #factories = new Map<K, Factory<T, A>>();

  constructor(factories?: Iterable<readonly [K, Factory<T, A>]>) {
    for (const [key, factory] of factories ?? []) this.register(key, factory);
  }

  /** Rejestruje fabrykę. Rzuca błąd, jeśli klucz jest zajęty, chyba że podano `override`. */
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

/**
 * Prototype (prototyp): nowe obiekty powstają przez kopiowanie istniejącej,
 * skonfigurowanej instancji, a nie budowanie od zera (i bez zależności od klas).
 */
import { deepClone } from '../shared/clone.js';

export { deepClone };

export interface Prototype<T> {
  clone(): T;
}

export function isPrototype(value: unknown): value is Prototype<unknown> {
  return typeof (value as Prototype<unknown> | null)?.clone === 'function';
}

/**
 * Klasa bazowa dająca podklasom głębokie `clone()`, które zachowuje klasę.
 * Nadpisz `clone()`, gdy klasa ma pola `#private` albo zasoby (połączenia,
 * uchwyty), których nie wolno współdzielić.
 */
export abstract class Cloneable implements Prototype<Cloneable> {
  clone(): this {
    return deepClone(this);
  }
}

/** Katalog gotowych prototypów. `create(key)` zwraca nową kopię. */
export class PrototypeRegistry<K extends PropertyKey, T extends Prototype<T>> {
  readonly #prototypes = new Map<K, T>();

  register(key: K, prototype: T): this {
    this.#prototypes.set(key, prototype);
    return this;
  }

  unregister(key: K): boolean {
    return this.#prototypes.delete(key);
  }

  has(key: K): boolean {
    return this.#prototypes.has(key);
  }

  keys(): K[] {
    return [...this.#prototypes.keys()];
  }

  create(key: K): T {
    const prototype = this.#prototypes.get(key);
    if (!prototype) throw new Error(`No prototype registered for "${String(key)}"`);
    return prototype.clone();
  }
}

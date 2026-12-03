/**
 * Prototype: create new objects by copying an existing, pre-configured instance
 * instead of building them from scratch (and without depending on their classes).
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
 * Base class giving subclasses a deep, prototype-preserving `clone()`.
 * Override `clone()` when a class holds `#private` fields or resources
 * (sockets, handles) that must not be shared.
 */
export abstract class Cloneable implements Prototype<Cloneable> {
  clone(): this {
    return deepClone(this);
  }
}

/** Catalogue of ready-made prototypes; `create(key)` returns a fresh copy. */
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

/**
 * Flyweight (pyłek): mieści więcej obiektów w pamięci, bo współdzieli ciężką,
 * niezmienną część ich stanu (stan wewnętrzny) zamiast trzymać ją w każdym
 * obiekcie. Część unikalna dla obiektu (stan zewnętrzny) zostaje u klienta.
 */
import { stableKey } from '../shared/key.js';

export class FlyweightFactory<State, Flyweight> {
  readonly #cache = new Map<string, Flyweight>();
  readonly #create: (state: State) => Flyweight;
  readonly #keyOf: (state: State) => string;

  /**
   * @param create tworzy pyłek dla stanu, który pojawia się pierwszy raz.
   * @param keyOf rozpoznaje równe stany. Domyślnie stabilny klucz JSON.
   */
  constructor(create: (state: State) => Flyweight, keyOf: (state: State) => string = stableKey) {
    this.#create = create;
    this.#keyOf = keyOf;
  }

  /** Zwraca współdzielony pyłek dla `state`, tworząc go przy pierwszym żądaniu. */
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

  /** Liczba dotychczas utworzonych, unikalnych pyłków. */
  get size(): number {
    return this.#cache.size;
  }

  clear(): void {
    this.#cache.clear();
  }
}

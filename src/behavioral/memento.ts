/**
 * Memento (pamiątka): zapis i przywracanie poprzedniego stanu obiektu bez
 * ujawniania jego wnętrza. Originator tworzy migawki, a caretaker przechowuje
 * historię, ale nigdy nie zagląda do środka.
 */
import { deepClone } from '../shared/clone.js';

/** Niezmienna migawka. `getState()` zawsze zwraca świeżą kopię. */
export class Memento<S> {
  readonly #state: S;
  readonly createdAt: Date;
  readonly label: string | undefined;

  constructor(state: S, label?: string) {
    this.#state = deepClone(state);
    this.createdAt = new Date();
    this.label = label;
  }

  getState(): S {
    return deepClone(this.#state);
  }
}

export interface Originator<S> {
  save(label?: string): Memento<S>;
  restore(memento: Memento<S>): void;
}

export interface CaretakerOptions {
  /** Maksymalna liczba migawek. Najstarsze są usuwane. Domyślnie bez limitu. */
  limit?: number;
}

/**
 * Przechowuje migawki originatora. Wołaj `backup()` *przed* każdą zmianą.
 * `undo()` wraca do ostatniej kopii, `redo()` odwraca cofnięcie.
 */
export class Caretaker<S> {
  readonly #originator: Originator<S>;
  readonly #limit: number;
  readonly #undoStack: Memento<S>[] = [];
  readonly #redoStack: Memento<S>[] = [];

  constructor(originator: Originator<S>, { limit = Infinity }: CaretakerOptions = {}) {
    this.#originator = originator;
    this.#limit = limit;
  }

  backup(label?: string): void {
    this.#undoStack.push(this.#originator.save(label));
    if (this.#undoStack.length > this.#limit) this.#undoStack.shift();
    this.#redoStack.length = 0;
  }

  undo(): boolean {
    const memento = this.#undoStack.pop();
    if (!memento) return false;
    this.#redoStack.push(this.#originator.save());
    this.#originator.restore(memento);
    return true;
  }

  redo(): boolean {
    const memento = this.#redoStack.pop();
    if (!memento) return false;
    this.#undoStack.push(this.#originator.save());
    this.#originator.restore(memento);
    return true;
  }

  get canUndo(): boolean {
    return this.#undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.#redoStack.length > 0;
  }

  /** Migawki dostępne dla `undo()`, od najstarszej. */
  get history(): readonly Memento<S>[] {
    return [...this.#undoStack];
  }

  clear(): void {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
  }
}

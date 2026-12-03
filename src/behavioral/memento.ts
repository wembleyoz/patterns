/**
 * Memento: save and restore an object's previous state without exposing its
 * internals. The originator creates snapshots; the caretaker keeps the history
 * but never looks inside.
 */
import { deepClone } from '../shared/clone.js';

/** Immutable snapshot. `getState()` always returns a fresh copy. */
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
  /** Maximum number of snapshots kept; the oldest are dropped. Default: unlimited. */
  limit?: number;
}

/**
 * Keeps snapshots of an originator. Call `backup()` *before* each change;
 * `undo()` goes back to the latest backup, `redo()` reverses an undo.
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

  /** Snapshots available to `undo()`, oldest first. */
  get history(): readonly Memento<S>[] {
    return [...this.#undoStack];
  }

  clear(): void {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
  }
}

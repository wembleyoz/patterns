/**
 * Command: turn a request into a stand-alone object. Commands can be queued,
 * logged, passed around and, when they know how to revert themselves, undone.
 */

export interface Command {
  execute(): void;
  /** Present on commands that can be reverted. */
  undo?(): void;
  /** Human-readable name, e.g. for an "Undo <label>" menu item. */
  readonly label?: string;
}

export interface UndoableCommand extends Command {
  undo(): void;
}

export function createCommand(execute: () => void, undo: () => void, label?: string): UndoableCommand;
export function createCommand(execute: () => void, undo?: () => void, label?: string): Command;
export function createCommand(execute: () => void, undo?: () => void, label?: string): Command {
  return { execute, ...(undo && { undo }), ...(label !== undefined && { label }) };
}

/**
 * Runs several commands as one. If a command fails, the ones already executed
 * are undone, so the macro is all-or-nothing.
 */
export class MacroCommand implements UndoableCommand {
  readonly #commands: readonly UndoableCommand[];
  readonly label: string | undefined;

  constructor(commands: readonly UndoableCommand[], label?: string) {
    this.#commands = [...commands];
    this.label = label;
  }

  execute(): void {
    const done: UndoableCommand[] = [];
    try {
      for (const command of this.#commands) {
        command.execute();
        done.push(command);
      }
    } catch (error) {
      for (const command of done.reverse()) command.undo();
      throw error;
    }
  }

  undo(): void {
    for (const command of [...this.#commands].reverse()) command.undo();
  }
}

export interface CommandHistoryOptions {
  /** Maximum number of undo steps kept; the oldest are dropped. Default: unlimited. */
  limit?: number;
}

/** Invoker with undo/redo stacks. Commands without `undo` run but are not recorded. */
export class CommandHistory {
  readonly #undoStack: UndoableCommand[] = [];
  readonly #redoStack: UndoableCommand[] = [];
  readonly #limit: number;

  constructor({ limit = Infinity }: CommandHistoryOptions = {}) {
    this.#limit = limit;
  }

  execute(command: Command): void {
    command.execute();
    if (!isUndoable(command)) return;
    this.#undoStack.push(command);
    if (this.#undoStack.length > this.#limit) this.#undoStack.shift();
    this.#redoStack.length = 0;
  }

  undo(): boolean {
    const command = this.#undoStack.pop();
    if (!command) return false;
    command.undo();
    this.#redoStack.push(command);
    return true;
  }

  redo(): boolean {
    const command = this.#redoStack.pop();
    if (!command) return false;
    command.execute();
    this.#undoStack.push(command);
    return true;
  }

  get canUndo(): boolean {
    return this.#undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.#redoStack.length > 0;
  }

  /** The command `undo()` would revert next. */
  peekUndo(): UndoableCommand | undefined {
    return this.#undoStack.at(-1);
  }

  /** The command `redo()` would run next. */
  peekRedo(): UndoableCommand | undefined {
    return this.#redoStack.at(-1);
  }

  clear(): void {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
  }
}

function isUndoable(command: Command): command is UndoableCommand {
  return typeof command.undo === 'function';
}

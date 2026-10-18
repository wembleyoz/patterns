/**
 * Command (polecenie): zamienia żądanie w samodzielny obiekt. Polecenia można
 * kolejkować, logować, przekazywać, a jeśli wiedzą, jak się odwrócić, także cofać.
 */

export interface Command {
  execute(): void;
  /** Obecne w poleceniach, które można cofnąć. */
  undo?(): void;
  /** Czytelna nazwa, np. do pozycji menu „Cofnij: <label>”. */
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
 * Wykonuje kilka poleceń jako jedno. Jeśli któreś zawiedzie, wykonane wcześniej
 * zostają cofnięte, więc makro działa na zasadzie „wszystko albo nic”.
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
  /** Maksymalna liczba kroków cofania. Najstarsze są usuwane. Domyślnie bez limitu. */
  limit?: number;
}

/** Wykonawca ze stosami cofania i ponawiania. Polecenia bez `undo` są wykonywane, ale nie trafiają do historii. */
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

  /** Polecenie, które cofnie następne `undo()`. */
  peekUndo(): UndoableCommand | undefined {
    return this.#undoStack.at(-1);
  }

  /** Polecenie, które wykona następne `redo()`. */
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

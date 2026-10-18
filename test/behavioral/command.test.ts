import { describe, expect, it, vi } from 'vitest';
import { CommandHistory, MacroCommand, createCommand, type UndoableCommand } from '../../src/behavioral/command.js';

class Editor {
  text = '';
}
const typeText = (editor: Editor, value: string): UndoableCommand => {
  let backup = '';
  return createCommand(
    () => {
      backup = editor.text;
      editor.text += value;
    },
    () => {
      editor.text = backup;
    },
    `type "${value}"`,
  );
};

describe('Command', () => {
  it('undoes and redoes', () => {
    const editor = new Editor();
    const history = new CommandHistory();

    history.execute(typeText(editor, 'Hello'));
    history.execute(typeText(editor, ' world'));
    expect(editor.text).toBe('Hello world');
    expect(history.peekUndo()?.label).toBe('type " world"');

    history.undo();
    expect(editor.text).toBe('Hello');
    history.redo();
    expect(editor.text).toBe('Hello world');

    history.undo();
    history.execute(typeText(editor, '!'));
    expect(history.canRedo).toBe(false);
    expect(editor.text).toBe('Hello!');
  });

  it('runs non-undoable commands without recording them', () => {
    const history = new CommandHistory();
    const execute = vi.fn();
    history.execute(createCommand(execute));
    expect(execute).toHaveBeenCalled();
    expect(history.canUndo).toBe(false);
    expect(history.undo()).toBe(false);
  });

  it('respects the history limit', () => {
    const editor = new Editor();
    const history = new CommandHistory({ limit: 2 });
    for (const ch of 'abc') history.execute(typeText(editor, ch));
    expect(history.undo() && history.undo()).toBe(true);
    expect(history.undo()).toBe(false);
    expect(editor.text).toBe('a');
  });

  it('macro commands are all-or-nothing', () => {
    const editor = new Editor();
    const failing = createCommand(
      () => {
        throw new Error('boom');
      },
      () => {},
    );
    expect(() => new MacroCommand([typeText(editor, 'a'), typeText(editor, 'b'), failing]).execute()).toThrow('boom');
    expect(editor.text).toBe('');

    const macro = new MacroCommand([typeText(editor, 'a'), typeText(editor, 'b')], 'type ab');
    macro.execute();
    expect(editor.text).toBe('ab');
    macro.undo();
    expect(editor.text).toBe('');
  });
});

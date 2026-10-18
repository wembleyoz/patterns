import { describe, expect, it } from 'vitest';
import { Caretaker, Memento, type Originator } from '../../src/behavioral/memento.js';

type EditorState = { text: string; cursor: { x: number; y: number } };

class Editor implements Originator<EditorState> {
  #state: EditorState = { text: '', cursor: { x: 0, y: 0 } };
  type(text: string) {
    this.#state.text += text;
    this.#state.cursor.x += text.length;
  }
  get state(): Readonly<EditorState> {
    return this.#state;
  }
  save(label?: string) {
    return new Memento(this.#state, label);
  }
  restore(memento: Memento<EditorState>) {
    this.#state = memento.getState();
  }
}

describe('Memento', () => {
  it('snapshots are independent copies', () => {
    const editor = new Editor();
    editor.type('a');
    const snapshot = editor.save('after a');
    editor.type('b');
    expect(snapshot.getState()).toEqual({ text: 'a', cursor: { x: 1, y: 0 } });
    expect(snapshot.label).toBe('after a');
    expect(snapshot.createdAt).toBeInstanceOf(Date);
  });

  it('undoes and redoes through a caretaker', () => {
    const editor = new Editor();
    const history = new Caretaker(editor, { limit: 10 });

    history.backup();
    editor.type('Hello');
    history.backup();
    editor.type(' world');

    expect(history.undo()).toBe(true);
    expect(editor.state.text).toBe('Hello');
    expect(history.undo()).toBe(true);
    expect(editor.state.text).toBe('');
    expect(history.undo()).toBe(false);

    expect(history.redo()).toBe(true);
    expect(editor.state.text).toBe('Hello');
    expect(history.redo()).toBe(true);
    expect(editor.state).toEqual({ text: 'Hello world', cursor: { x: 11, y: 0 } });
    expect(history.canRedo).toBe(false);
  });

  it('drops the oldest snapshots past the limit', () => {
    const editor = new Editor();
    const history = new Caretaker(editor, { limit: 2 });
    for (const ch of 'abc') {
      history.backup();
      editor.type(ch);
    }
    expect(history.history).toHaveLength(2);
    history.undo();
    history.undo();
    expect(editor.state.text).toBe('a');
  });
});

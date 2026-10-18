import { describe, expect, it, vi } from 'vitest';
import { ObservableValue, Subject, TypedEmitter, type Observer } from '../../src/behavioral/observer.js';

describe('Observer', () => {
  it('notifies function and object subscribers', () => {
    const store = new Subject<string>();
    const emailAlerts = vi.fn();
    const logger: Observer<string> & { seen: string[] } = { seen: [], update(v) { this.seen.push(v); } };

    const unsubscribe = store.subscribe(emailAlerts);
    store.subscribe(logger);
    store.subscribe(logger);
    expect(store.observerCount).toBe(2);

    store.notify('new iPhone in stock');
    unsubscribe();
    store.notify('restocked');

    expect(emailAlerts).toHaveBeenCalledTimes(1);
    expect(logger.seen).toEqual(['new iPhone in stock', 'restocked']);
  });

  it('keeps notifying after a listener throws, then rethrows', () => {
    const subject = new Subject<number>();
    const after = vi.fn();
    subject.subscribe(() => {
      throw new Error('one');
    });
    subject.subscribe(after);
    expect(() => subject.notify(1)).toThrow('one');
    expect(after).toHaveBeenCalledWith(1);

    subject.subscribe(() => {
      throw new Error('two');
    });
    expect(() => subject.notify(2)).toThrow(AggregateError);
  });

  it('observable values notify only on change', () => {
    const count = new ObservableValue(0);
    const seen: number[] = [];
    count.watch((n) => seen.push(n));
    count.value = 1;
    count.value = 1;
    count.modify((n) => n + 1);
    expect(seen).toEqual([0, 1, 2]);
  });

  it('typed emitter supports on/once/off', () => {
    const events = new TypedEmitter<{ opened: { path: string }; closed: void }>();
    const opened: string[] = [];
    const onClosed = vi.fn();

    events.on('opened', ({ path }) => opened.push(path));
    events.once('closed', onClosed);
    events.emit('opened', { path: 'a.txt' });
    events.emit('closed');
    events.emit('closed');

    expect(opened).toEqual(['a.txt']);
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(events.listenerCount()).toBe(1);
    events.clear('opened');
    expect(events.listenerCount('opened')).toBe(0);

    // @ts-expect-error — payload is required for 'opened'
    events.emit('opened');
  });
});

import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import { computed, ObservableValue, Subject, TypedEmitter, type Observer } from '../../src/behavioral/observer.js';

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

    // @ts-expect-error: payload is required for 'opened'
    events.emit('opened');
  });
});

describe('computed', () => {
  it('derives a value from typed sources and follows their changes', () => {
    const price = new ObservableValue(10);
    const qty = new ObservableValue(2);
    const label = new ObservableValue('szt.');
    const total = computed([price, qty, label], (p, q, l) => {
      expectTypeOf(p).toEqualTypeOf<number>();
      expectTypeOf(l).toEqualTypeOf<string>();
      return `${p * q} zł za ${q} ${l}`;
    });
    expect(total.value).toBe('20 zł za 2 szt.');

    qty.value = 3;
    expect(total.value).toBe('30 zł za 3 szt.');
  });

  it('notifies only when the derived value actually changes', () => {
    const items = new ObservableValue([1, 2, 3]);
    const isEmpty = computed([items], (list) => list.length === 0);
    const listener = vi.fn();
    isEmpty.subscribe(listener);

    items.value = [4, 5];
    expect(listener).not.toHaveBeenCalled();
    items.value = [];
    expect(listener).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('chains computed values and supports watch', () => {
    const net = new ObservableValue(100);
    const gross = computed([net], (n) => n * 1.23);
    const rounded = computed([gross], (g) => Math.round(g));
    const seen: number[] = [];
    rounded.watch((value) => seen.push(value));

    net.value = 200;
    expect(seen).toEqual([123, 246]);
  });

  it('stops following its sources after dispose', () => {
    const count = new ObservableValue(1);
    const double = computed([count], (c) => c * 2);
    const listener = vi.fn();
    double.subscribe(listener);
    expect(count.observerCount).toBe(1);

    double.dispose();
    count.value = 5;
    expect(count.observerCount).toBe(0);
    expect(double.value).toBe(2);
    expect(listener).not.toHaveBeenCalled();
  });

  it('accepts a custom equality check', () => {
    const point = new ObservableValue({ x: 1, y: 1 });
    const rounded = computed(
      [point],
      (p) => ({ x: Math.round(p.x), y: Math.round(p.y) }),
      (a, b) => a.x === b.x && a.y === b.y,
    );
    const listener = vi.fn();
    rounded.subscribe(listener);
    point.value = { x: 1.2, y: 0.9 };
    expect(listener).not.toHaveBeenCalled();
    point.value = { x: 2, y: 1 };
    expect(listener).toHaveBeenCalledOnce();
  });
});

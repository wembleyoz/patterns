import { describe, expect, it, vi } from 'vitest';
import { decorate, decorateObject, withAfter, withBefore, withMemo, withRetry } from '../../src/structural/decorator.js';

interface DataSource {
  write(data: string): void;
  read(): string;
  readonly name: string;
}
class MemorySource implements DataSource {
  readonly name = 'memory';
  #data = '';
  write(data: string) {
    this.#data = data;
  }
  read() {
    return this.#data;
  }
}

const encryption = (inner: DataSource): Partial<DataSource> => ({
  write: (data) => inner.write([...data].reverse().join('')),
  read: () => [...inner.read()].reverse().join(''),
});
const compression = (inner: DataSource): Partial<DataSource> => ({
  write: (data) => inner.write(data.replace(/(.)\1+/g, (run, ch: string) => `${ch}${run.length}`)),
  read: () => inner.read().replace(/(\D)(\d+)/g, (_, ch: string, n: string) => ch.repeat(Number(n))),
});

describe('Decorator', () => {
  it('stacks object decorators and delegates the rest', () => {
    const raw = new MemorySource();
    const source = decorateObject(decorateObject(raw, encryption), compression);

    source.write('aaabcc');
    expect(raw.read()).toBe('2cb3a');
    expect(source.read()).toBe('aaabcc');
    expect(source.name).toBe('memory');
  });

  it('composes function decorators, first = outermost', () => {
    const calls: string[] = [];
    const add = (a: number, b: number) => a + b;
    const wrapped = decorate(
      add,
      withBefore(() => calls.push('outer')),
      withBefore(() => calls.push('inner')),
      withAfter((result) => calls.push(`= ${result}`)),
    );
    expect(wrapped(1, 2)).toBe(3);
    expect(calls).toEqual(['outer', 'inner', '= 3']);
  });

  it('memoizes', () => {
    const slow = vi.fn((n: number) => n * 2);
    const fast = decorate(slow, withMemo());
    fast(2);
    fast(2);
    fast(3);
    expect(slow).toHaveBeenCalledTimes(2);
  });

  it('does not memoize rejected promises', async () => {
    let calls = 0;
    const load = decorate(async (id: string) => {
      if (++calls === 1) throw new Error('offline');
      return id;
    }, withMemo());
    await expect(load('a')).rejects.toThrow('offline');
    await expect(load('a')).resolves.toBe('a');
    await load('a');
    expect(calls).toBe(2);
  });

  it('retries async functions', async () => {
    let attempts = 0;
    const flaky = async (x: number) => {
      if (++attempts < 3) throw new Error('flaky');
      return x;
    };
    await expect(decorate(flaky, withRetry({ retries: 2 }))(7)).resolves.toBe(7);

    attempts = 0;
    await expect(decorate(flaky, withRetry({ retries: 1 }))(7)).rejects.toThrow('flaky');

    attempts = 0;
    const noRetry = decorate(flaky, withRetry({ shouldRetry: () => false }));
    await expect(noRetry(1)).rejects.toThrow('flaky');
    expect(attempts).toBe(1);
  });
});

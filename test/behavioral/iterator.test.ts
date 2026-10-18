import { describe, expect, it } from 'vitest';
import { Iter, iter, range } from '../../src/behavioral/iterator.js';
import { tree } from '../../src/structural/composite.js';

describe('Iterator', () => {
  it('chains lazy operations', () => {
    let pulled = 0;
    const source = {
      *[Symbol.iterator]() {
        for (let i = 1; ; i++) {
          pulled++;
          yield i;
        }
      },
    };
    const result = iter(source)
      .filter((n) => n % 2 === 0)
      .map((n) => n * 10)
      .take(3)
      .toArray();
    expect(result).toEqual([20, 40, 60]);
    expect(pulled).toBe(6);
  });

  it('is re-iterable over re-iterable sources', () => {
    const evens = range(10).filter((n) => n % 2 === 0);
    expect(evens.toArray()).toEqual([0, 2, 4, 6, 8]);
    expect(evens.count()).toBe(5);
  });

  it('provides chunk, zip, enumerate, skip, takeWhile, flatMap', () => {
    expect(range(1, 6).chunk(2).toArray()).toEqual([[1, 2], [3, 4], [5]]);
    expect(iter('abc').zip(range(10)).toArray()).toEqual([['a', 0], ['b', 1], ['c', 2]]);
    expect(iter(['x', 'y']).enumerate().toArray()).toEqual([[0, 'x'], [1, 'y']]);
    expect(range(10).skip(7).toArray()).toEqual([7, 8, 9]);
    expect(range(10).takeWhile((n) => n < 3).toArray()).toEqual([0, 1, 2]);
    expect(iter([[1], [2, 3]]).flatMap((a) => a).toArray()).toEqual([1, 2, 3]);
    expect(range(10, 0, -3).toArray()).toEqual([10, 7, 4, 1]);
    expect(() => range(1).chunk(0)).toThrow(RangeError);
  });

  it('has terminal operations', () => {
    const numbers = new Iter(new Set([3, 1, 4]));
    expect(numbers.reduce((a, b) => a + b, 0)).toBe(8);
    expect(numbers.first()).toBe(3);
    expect(numbers.find((n) => n > 3)).toBe(4);
    expect(numbers.some((n) => n === 1)).toBe(true);
    expect(numbers.every((n) => n > 0)).toBe(true);
  });

  it('iterates custom collections', () => {
    const fs = tree('/', tree('etc', tree('hosts')), tree('tmp'));
    expect(iter(fs.walk('breadth-first')).map((n) => n.value).toArray()).toEqual(['/', 'etc', 'tmp', 'hosts']);
  });
});

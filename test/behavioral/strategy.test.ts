import { describe, expect, it } from 'vitest';
import { StrategyContext } from '../../src/behavioral/strategy.js';

type Point = { x: number; y: number };
type RouteStrategy = (from: Point, to: Point) => number;

const manhattan: RouteStrategy = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const straight: RouteStrategy = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('Strategy', () => {
  it('switches algorithms at runtime', () => {
    const navigator = new StrategyContext<'road' | 'walking', RouteStrategy>({ road: manhattan, walking: straight }, 'road');
    const a = { x: 0, y: 0 };
    const b = { x: 3, y: 4 };

    expect(navigator.execute(a, b)).toBe(7);
    expect(navigator.use('walking').execute(a, b)).toBe(5);
    expect(navigator.current).toBe('walking');
    expect(navigator.executeWith('road', a, b)).toBe(7);
    expect(navigator.current).toBe('walking');
    expect(navigator.keys()).toEqual(['road', 'walking']);

    navigator.set('walking', () => 0);
    expect(navigator.execute(a, b)).toBe(0);
    expect(() => navigator.use('bike' as 'road')).toThrow(/Unknown strategy/);
  });
});

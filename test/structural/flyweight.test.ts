import { describe, expect, it, vi } from 'vitest';
import { FlyweightFactory } from '../../src/structural/flyweight.js';

type TreeType = { name: string; color: string; texture: string };

describe('Flyweight', () => {
  it('shares intrinsic state between many objects', () => {
    const create = vi.fn((state: TreeType) => Object.freeze({ ...state }));
    const types = new FlyweightFactory(create);

    // a forest: extrinsic state (x, y) per tree, intrinsic state shared
    const forest = Array.from({ length: 1000 }, (_, i) => ({
      x: i,
      y: i * 2,
      type: types.get(i % 2 ? { name: 'oak', color: 'green', texture: 'rough' } : { texture: 'smooth', color: 'white', name: 'birch' }),
    }));

    expect(forest).toHaveLength(1000);
    expect(types.size).toBe(2);
    expect(create).toHaveBeenCalledTimes(2);
    expect(forest[1]!.type).toBe(forest[3]!.type);
    expect(types.has({ color: 'green', name: 'oak', texture: 'rough' })).toBe(true);
    types.clear();
    expect(types.size).toBe(0);
  });

  it('accepts a custom key', () => {
    const fonts = new FlyweightFactory((name: string) => ({ name }), (name) => name.toLowerCase());
    expect(fonts.get('Arial')).toBe(fonts.get('ARIAL'));
  });
});

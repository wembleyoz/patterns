import { describe, expect, it } from 'vitest';
import { Cloneable, PrototypeRegistry, deepClone, isPrototype } from '../../src/creational/prototype.js';

class Shape extends Cloneable {
  constructor(
    public x = 0,
    public y = 0,
    public color = 'black',
    public tags: string[] = [],
  ) {
    super();
  }
}

class Circle extends Shape {
  radius = 1;
  area() {
    return Math.PI * this.radius ** 2;
  }
}

describe('Prototype', () => {
  it('clones deeply and keeps the class', () => {
    const original = new Circle(1, 2, 'red', ['a']);
    const copy = original.clone();

    expect(copy).toBeInstanceOf(Circle);
    expect(copy).not.toBe(original);
    expect(copy).toEqual(original);
    copy.tags.push('b');
    expect(original.tags).toEqual(['a']);
    expect(copy.area()).toBeCloseTo(Math.PI);
  });

  it('handles cycles and built-in collections', () => {
    const node: { self?: unknown; when: Date; map: Map<string, number[]>; set: Set<number> } = {
      when: new Date(0),
      map: new Map([['k', [1]]]),
      set: new Set([1]),
    };
    node.self = node;
    const copy = deepClone(node);

    expect(copy.self).toBe(copy);
    expect(copy.when).not.toBe(node.when);
    expect(copy.when.getTime()).toBe(0);
    expect(copy.map.get('k')).not.toBe(node.map.get('k'));
    expect(copy.set.has(1)).toBe(true);
  });

  it('creates copies of registered prototypes', () => {
    const registry = new PrototypeRegistry<string, Shape>()
      .register('big-red-circle', Object.assign(new Circle(0, 0, 'red'), { radius: 10 }));
    const a = registry.create('big-red-circle');
    const b = registry.create('big-red-circle');

    expect(a).not.toBe(b);
    expect((a as Circle).radius).toBe(10);
    expect(isPrototype(a)).toBe(true);
    expect(isPrototype({})).toBe(false);
    expect(() => registry.create('missing')).toThrow(/No prototype/);
  });
});

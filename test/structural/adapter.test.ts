import { describe, expect, it } from 'vitest';
import { Adapter, adaptFunction, adaptObject } from '../../src/structural/adapter.js';

interface RoundPeg {
  getRadius(): number;
}
class SquarePeg {
  constructor(public width: number) {}
}
const fitsHole = (holeRadius: number, peg: RoundPeg) => holeRadius >= peg.getRadius();

describe('Adapter', () => {
  it('adapts with a class', () => {
    class SquarePegAdapter extends Adapter<SquarePeg> implements RoundPeg {
      getRadius() {
        return (this.adaptee.width * Math.SQRT2) / 2;
      }
    }
    expect(fitsHole(5, new SquarePegAdapter(new SquarePeg(5)))).toBe(true);
    expect(fitsHole(5, new SquarePegAdapter(new SquarePeg(10)))).toBe(false);
  });

  it('adapts an object with live mapping', () => {
    const peg = new SquarePeg(5);
    const adapted = adaptObject<SquarePeg, RoundPeg & { width: number }>(peg, {
      getRadius: (p) => () => (p.width * Math.SQRT2) / 2,
      width: (p) => p.width,
    });
    expect(fitsHole(5, adapted)).toBe(true);
    peg.width = 10;
    expect(adapted.width).toBe(10);
    expect(fitsHole(5, adapted)).toBe(false);
  });

  it('adapts a function signature', () => {
    // Third-party API takes XML and returns XML; our code speaks objects.
    const legacyAnalytics = (xml: string) => `<result>${xml.length}</result>`;
    const analyze = adaptFunction(legacyAnalytics, {
      args: (data: { items: string[] }) => [`<items>${data.items.join('')}</items>`] as [string],
      result: (xml) => Number(/<result>(\d+)<\/result>/.exec(xml)?.[1]),
    });
    expect(analyze({ items: ['ab', 'c'] })).toBe('<items>abc</items>'.length);
  });
});

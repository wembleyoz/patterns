import { describe, expect, expectTypeOf, it } from 'vitest';
import { createVisitor, visit, visitAll, type Visitable } from '../../src/behavioral/visitor.js';

type Shape =
  | { type: 'dot'; x: number; y: number }
  | { type: 'circle'; x: number; y: number; radius: number }
  | { type: 'rectangle'; x: number; y: number; width: number; height: number };

const shapes: Shape[] = [
  { type: 'dot', x: 1, y: 1 },
  { type: 'circle', x: 0, y: 0, radius: 2 },
  { type: 'rectangle', x: 0, y: 0, width: 3, height: 4 },
];

describe('Visitor', () => {
  it('adds operations to a union without touching it', () => {
    const toXml = createVisitor<Shape, string>({
      dot: (d) => `<dot x="${d.x}" y="${d.y}"/>`,
      circle: (c) => `<circle r="${c.radius}"/>`,
      rectangle: (r) => `<rect w="${r.width}" h="${r.height}"/>`,
    });
    expect(shapes.map(toXml)).toEqual(['<dot x="1" y="1"/>', '<circle r="2"/>', '<rect w="3" h="4"/>']);

    const area = shapes.map((s) =>
      visit(s, { dot: () => 0, circle: (c) => Math.PI * c.radius ** 2, rectangle: (r) => r.width * r.height }),
    );
    expect(area[2]).toBe(12);
    expectTypeOf(area).toEqualTypeOf<number[]>();
  });

  it('is exhaustive unless a fallback is given', () => {
    // @ts-expect-error — 'rectangle' handler is missing
    createVisitor<Shape, number>({ dot: () => 0, circle: () => 1 });

    const isRound = createVisitor<Shape, boolean>({ circle: () => true }, () => false);
    expect(shapes.map(isRound)).toEqual([false, true, false]);
  });

  it('supports classic double dispatch', () => {
    interface ExportVisitor {
      city(node: City): string;
      industry(node: Industry): string;
    }
    class City implements Visitable<ExportVisitor, string> {
      accept(v: ExportVisitor) {
        return v.city(this);
      }
    }
    class Industry implements Visitable<ExportVisitor, string> {
      accept(v: ExportVisitor) {
        return v.industry(this);
      }
    }
    const xmlExport: ExportVisitor = { city: () => '<city/>', industry: () => '<industry/>' };
    expect(visitAll([new City(), new Industry()], xmlExport)).toEqual(['<city/>', '<industry/>']);
  });
});

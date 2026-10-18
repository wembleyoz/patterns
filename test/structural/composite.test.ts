import { describe, expect, it } from 'vitest';
import { TreeNode, tree } from '../../src/structural/composite.js';

type Item = { name: string; price: number };
const item = (name: string, price = 0) => ({ name, price });

describe('Composite', () => {
  const order = () =>
    tree<Item>(
      item('order'),
      tree(item('phone', 500), tree(item('charger', 20))),
      tree(item('box'), tree(item('headphones', 100)), tree(item('small box'), tree(item('cable', 5)))),
    );

  it('treats leaves and containers uniformly via fold', () => {
    const total = order().fold<number>((value, children) => value.price + children.reduce((a, b) => a + b, 0));
    expect(total).toBe(625);
  });

  it('traverses depth-first and breadth-first', () => {
    const names = (order: 'depth-first' | 'breadth-first') => [...root.walk(order)].map((n) => n.value.name);
    const root = order();
    expect(names('depth-first')).toEqual(['order', 'phone', 'charger', 'box', 'headphones', 'small box', 'cable']);
    expect(names('breadth-first')).toEqual(['order', 'phone', 'box', 'charger', 'headphones', 'small box', 'cable']);
    expect([...root].length).toBe(7);
  });

  it('maintains parent links and prevents cycles', () => {
    const root = order();
    const cable = root.find((n) => n.value.name === 'cable')!;
    expect(cable.depth).toBe(3);
    expect(cable.root).toBe(root);
    expect(cable.isLeaf).toBe(true);

    const phone = root.children[0]!;
    phone.add(cable); // moves the node
    expect(cable.parent).toBe(phone);
    expect(root.find((n) => n.value.name === 'small box')!.isLeaf).toBe(true);
    expect(() => cable.add(root)).toThrow(/own subtree/);

    cable.detach();
    expect(cable.isRoot).toBe(true);
  });

  it('maps a tree to a new one of the same shape', () => {
    const names = order().map((v) => v.name.toUpperCase());
    expect(names).toBeInstanceOf(TreeNode);
    expect([...names]).toContain('HEADPHONES');
  });
});

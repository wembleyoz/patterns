/**
 * Composite: compose objects into tree structures and work with the whole tree
 * as if it were a single object (a box containing products and other boxes).
 *
 * {@link TreeNode} is the generic tree; {@link TreeNode.fold} is the "operation"
 * that leaves and composites both answer (e.g. the total price of a box).
 */

export type TraversalOrder = 'depth-first' | 'breadth-first';

export class TreeNode<T> implements Iterable<T> {
  value: T;
  #parent: TreeNode<T> | null = null;
  readonly #children: TreeNode<T>[] = [];

  constructor(value: T, children: Iterable<TreeNode<T>> = []) {
    this.value = value;
    this.add(...children);
  }

  get parent(): TreeNode<T> | null {
    return this.#parent;
  }

  get children(): readonly TreeNode<T>[] {
    return this.#children;
  }

  get isLeaf(): boolean {
    return this.#children.length === 0;
  }

  get isRoot(): boolean {
    return this.#parent === null;
  }

  /** Distance from the root (root = 0). */
  get depth(): number {
    let depth = 0;
    for (let node = this.#parent; node; node = node.#parent) depth++;
    return depth;
  }

  get root(): TreeNode<T> {
    let node: TreeNode<T> = this;
    while (node.#parent) node = node.#parent;
    return node;
  }

  /** Appends children, moving them out of their previous parent if needed. */
  add(...nodes: TreeNode<T>[]): this {
    for (const node of nodes) {
      for (let ancestor: TreeNode<T> | null = this; ancestor; ancestor = ancestor.#parent) {
        if (ancestor === node) throw new Error('Cannot add a node to its own subtree');
      }
      node.detach();
      node.#parent = this;
      this.#children.push(node);
    }
    return this;
  }

  remove(node: TreeNode<T>): boolean {
    const index = this.#children.indexOf(node);
    if (index === -1) return false;
    this.#children.splice(index, 1);
    node.#parent = null;
    return true;
  }

  /** Removes this node from its parent; it becomes the root of its own tree. */
  detach(): this {
    this.#parent?.remove(this);
    return this;
  }

  /** Visits this node and all descendants (pre-order for depth-first). */
  *walk(order: TraversalOrder = 'depth-first'): Generator<TreeNode<T>> {
    if (order === 'breadth-first') {
      const queue: TreeNode<T>[] = [this];
      for (let i = 0; i < queue.length; i++) {
        const node = queue[i]!;
        yield node;
        queue.push(...node.#children);
      }
      return;
    }
    const stack: TreeNode<T>[] = [this];
    while (stack.length > 0) {
      const node = stack.pop()!;
      yield node;
      for (let i = node.#children.length - 1; i >= 0; i--) stack.push(node.#children[i]!);
    }
  }

  /** Iterates over values, depth-first. */
  *[Symbol.iterator](): Iterator<T> {
    for (const node of this.walk()) yield node.value;
  }

  find(predicate: (node: TreeNode<T>) => boolean, order?: TraversalOrder): TreeNode<T> | undefined {
    for (const node of this.walk(order)) if (predicate(node)) return node;
    return undefined;
  }

  /**
   * Bottom-up reduction: every node combines its own value with its children's
   * results. Leaves receive an empty `childResults` array.
   */
  fold<R>(combine: (value: T, childResults: R[], node: TreeNode<T>) => R): R {
    return combine(
      this.value,
      this.#children.map((child) => child.fold(combine)),
      this,
    );
  }

  /** Builds a new tree of the same shape with mapped values. */
  map<U>(fn: (value: T, node: TreeNode<T>) => U): TreeNode<U> {
    return new TreeNode(
      fn(this.value, this),
      this.#children.map((child) => child.map(fn)),
    );
  }
}

/** Shorthand: `tree('root', tree('a'), tree('b', tree('b1')))`. */
export function tree<T>(value: T, ...children: TreeNode<T>[]): TreeNode<T> {
  return new TreeNode(value, children);
}

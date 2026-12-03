/**
 * Visitor: separate algorithms from the objects they operate on, so new
 * operations (export to XML, compute area, …) can be added without changing the
 * element classes.
 *
 * - {@link createVisitor}: the idiomatic TypeScript form for discriminated unions,
 *   with compile-time exhaustiveness (a missing case is a type error).
 * - {@link Visitable}: the classic double-dispatch form for class hierarchies.
 */

export type Discriminated = { readonly type: string };

/** One handler per variant of `T`, keyed by its `type`. */
export type VisitorHandlers<T extends Discriminated, R> = {
  readonly [K in T['type']]: (node: Extract<T, { type: K }>) => R;
};

export function createVisitor<T extends Discriminated, R>(handlers: VisitorHandlers<T, R>): (node: T) => R;
export function createVisitor<T extends Discriminated, R>(
  handlers: Partial<VisitorHandlers<T, R>>,
  otherwise: (node: T) => R,
): (node: T) => R;
export function createVisitor<T extends Discriminated, R>(
  handlers: Partial<VisitorHandlers<T, R>>,
  otherwise?: (node: T) => R,
): (node: T) => R {
  return (node) => {
    const handler = handlers[node.type as T['type']] as ((node: T) => R) | undefined;
    if (handler) return handler(node);
    if (otherwise) return otherwise(node);
    throw new Error(`No visitor handler for type "${node.type}"`);
  };
}

type ResultOf<F> = F extends (...args: never[]) => infer R ? R : never;

/**
 * Visits a single node in place: `visit(shape, { circle: …, square: … })`.
 * The result type is inferred as the union of the handlers' return types.
 */
export function visit<T extends Discriminated, H extends VisitorHandlers<T, unknown>>(
  node: T,
  handlers: H,
): ResultOf<H[keyof H]> {
  return createVisitor<T, unknown>(handlers)(node) as ResultOf<H[keyof H]>;
}

/** Classic form: each element calls the visitor method meant for its own class. */
export interface Visitable<V, R = void> {
  accept(visitor: V): R;
}

/** Applies one visitor to many elements and collects the results. */
export function visitAll<V, R>(elements: Iterable<Visitable<V, R>>, visitor: V): R[] {
  return Array.from(elements, (element) => element.accept(visitor));
}

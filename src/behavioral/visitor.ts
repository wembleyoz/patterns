/**
 * Visitor (odwiedzający): oddziela algorytmy od obiektów, na których działają,
 * więc nowe operacje (eksport do XML, pole powierzchni, …) dodaje się bez zmiany
 * klas elementów.
 *
 * - {@link createVisitor}: idiomatyczna forma dla unii dyskryminowanych
 *   w TypeScripcie, z kontrolą kompletności (brak przypadku to błąd kompilacji).
 * - {@link Visitable}: klasyczna podwójna dyspozycja dla hierarchii klas.
 */

export type Discriminated = { readonly type: string };

/** Po jednej funkcji obsługi na każdy wariant `T`, według pola `type`. */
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
 * Odwiedza pojedynczy węzeł: `visit(shape, { circle: …, square: … })`. Typ
 * wyniku to unia typów zwracanych przez funkcje obsługi.
 */
export function visit<T extends Discriminated, H extends VisitorHandlers<T, unknown>>(
  node: T,
  handlers: H,
): ResultOf<H[keyof H]> {
  return createVisitor<T, unknown>(handlers)(node) as ResultOf<H[keyof H]>;
}

/** Forma klasyczna: każdy element woła metodę wizytora przeznaczoną dla swojej klasy. */
export interface Visitable<V, R = void> {
  accept(visitor: V): R;
}

/** Stosuje jeden wizytor do wielu elementów i zbiera wyniki. */
export function visitAll<V, R>(elements: Iterable<Visitable<V, R>>, visitor: V): R[] {
  return Array.from(elements, (element) => element.accept(visitor));
}

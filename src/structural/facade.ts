/**
 * Facade: a simple interface to a complex subsystem (a library, a framework, a
 * set of services). Clients call a few task-level operations instead of
 * orchestrating many objects themselves.
 */

/** Base for class-style facades. */
export abstract class Facade<Subsystems> {
  protected readonly subsystems: Subsystems;

  constructor(subsystems: Subsystems) {
    this.subsystems = subsystems;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type FacadeOperations<S> = Record<string, (subsystems: S, ...args: any[]) => unknown>;

/** The public API: every operation without its first (`subsystems`) parameter. */
export type FacadeApi<S, O extends FacadeOperations<S>> = {
  readonly [K in keyof O]: O[K] extends (subsystems: S, ...args: infer A) => infer R ? (...args: A) => R : never;
};

/**
 * Builds a facade object from subsystems and task-level operations:
 *
 * ```ts
 * const video = createFacade({ codec, mixer }, {
 *   convert: ({ codec, mixer }, file: string) => mixer.fix(codec.decode(file)),
 * });
 * video.convert('cat.ogg');
 * ```
 */
export function createFacade<S, O extends FacadeOperations<S>>(subsystems: S, operations: O): FacadeApi<S, O> {
  const api: Record<string, unknown> = {};
  for (const [name, operation] of Object.entries(operations)) {
    api[name] = (...args: unknown[]) => operation(subsystems, ...args);
  }
  return Object.freeze(api) as FacadeApi<S, O>;
}

/**
 * Template Method: the skeleton of an algorithm is fixed in a base, and
 * variants override only particular steps.
 *
 * In TypeScript the classic form is simply an abstract class whose public method
 * calls protected abstract steps. {@link Template} offers the same idea without
 * inheritance: an ordered set of named steps where variants replace some of them.
 */

export type Step<C> = (context: C) => void | Promise<void>;

/** Marks a step that every variant must provide (an abstract step). */
export const abstractStep: unique symbol = Symbol('abstractStep');

export type StepDefinitions<C, K extends string> = { readonly [P in K]: Step<C> | typeof abstractStep };

export class Template<C, K extends string> {
  readonly #steps: StepDefinitions<C, K>;

  /** Steps run in property order, so use non-numeric names to keep it predictable. */
  constructor(steps: StepDefinitions<C, K>) {
    this.#steps = Object.freeze({ ...steps });
  }

  get stepNames(): K[] {
    return Object.keys(this.#steps) as K[];
  }

  /** A new template with some steps replaced. The skeleton (order) stays the same. */
  extend(overrides: { readonly [P in K]?: Step<C> | typeof abstractStep }): Template<C, K> {
    for (const name of Object.keys(overrides)) {
      if (!(name in this.#steps)) throw new Error(`Unknown step "${name}"`);
    }
    return new Template<C, K>({ ...this.#steps, ...overrides });
  }

  /** Runs every step in order, awaiting async ones. Resolves with the context. */
  async run(context: C): Promise<C> {
    for (const step of this.#resolved()) await step(context);
    return context;
  }

  /** Runs every step synchronously; throws if a step returns a promise. */
  runSync(context: C): C {
    for (const [index, step] of this.#resolved().entries()) {
      if (step(context) instanceof Promise) {
        throw new Error(`Step "${this.stepNames[index]}" is async; use run() instead of runSync()`);
      }
    }
    return context;
  }

  #resolved(): Step<C>[] {
    return this.stepNames.map((name) => {
      const step: Step<C> | typeof abstractStep = this.#steps[name];
      if (step === abstractStep) throw new Error(`Step "${name}" is abstract and must be provided via extend()`);
      return step;
    });
  }
}

/**
 * Curried so the context type can be given while step names are inferred:
 * `defineTemplate<Report>()({ load: abstractStep, format: …, save: … })`.
 */
export function defineTemplate<C>() {
  return <K extends string>(steps: StepDefinitions<C, K>): Template<C, K> => new Template(steps);
}

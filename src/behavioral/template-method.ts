/**
 * Template Method (metoda szablonowa): szkielet algorytmu jest ustalony w jednym
 * miejscu, a warianty nadpisują tylko wybrane kroki.
 *
 * W TypeScripcie forma klasyczna to po prostu klasa abstrakcyjna, której publiczna
 * metoda woła chronione, abstrakcyjne kroki. {@link Template} realizuje tę samą
 * ideę bez dziedziczenia: uporządkowany zestaw nazwanych kroków, z których
 * warianty podmieniają wybrane.
 */

export type Step<C> = (context: C) => void | Promise<void>;

/** Oznacza krok, który każdy wariant musi dostarczyć (krok abstrakcyjny). */
export const abstractStep: unique symbol = Symbol('abstractStep');

export type StepDefinitions<C, K extends string> = { readonly [P in K]: Step<C> | typeof abstractStep };

export class Template<C, K extends string> {
  readonly #steps: StepDefinitions<C, K>;

  /** Kroki wykonują się w kolejności kluczy. Unikaj nazw liczbowych, żeby kolejność była przewidywalna. */
  constructor(steps: StepDefinitions<C, K>) {
    this.#steps = Object.freeze({ ...steps });
  }

  get stepNames(): K[] {
    return Object.keys(this.#steps) as K[];
  }

  /** Nowy szablon z podmienionymi krokami. Szkielet (kolejność) się nie zmienia. */
  extend(overrides: { readonly [P in K]?: Step<C> | typeof abstractStep }): Template<C, K> {
    for (const name of Object.keys(overrides)) {
      if (!(name in this.#steps)) throw new Error(`Unknown step "${name}"`);
    }
    return new Template<C, K>({ ...this.#steps, ...overrides });
  }

  /** Wykonuje kroki po kolei, czekając na asynchroniczne. Zwraca obietnicę kontekstu. */
  async run(context: C): Promise<C> {
    for (const step of this.#resolved()) await step(context);
    return context;
  }

  /** Wykonuje kroki synchronicznie. Rzuca błąd, jeśli krok zwróci obietnicę. */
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
 * Wywołanie dwuetapowe: typ kontekstu podajesz jawnie, a nazwy kroków są
 * wnioskowane: `defineTemplate<Report>()({ load: abstractStep, format: …, save: … })`.
 */
export function defineTemplate<C>() {
  return <K extends string>(steps: StepDefinitions<C, K>): Template<C, K> => new Template(steps);
}

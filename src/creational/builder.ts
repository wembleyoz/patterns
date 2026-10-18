/**
 * Builder (budowniczy): złożony obiekt powstaje krok po kroku. Ten sam proces
 * budowy (przepis wykonywany przez {@link Director}) może dać różne wyniki.
 */

export interface Builder<T> {
  build(): T;
  reset?(): void;
}

export interface ObjectBuilderOptions<T> {
  /** Wartości początkowe, przywracane też przez `reset()`. */
  defaults?: Partial<T>;
  /** Pola, które muszą być ustawione (różne od `undefined`) przed `build()`. */
  required?: readonly (keyof T)[];
  /** Dodatkowa walidacja. Rzuć wyjątek, żeby odrzucić zbudowany obiekt. */
  validate?: (value: T) => void;
}

/** Uniwersalny, łańcuchowy builder dla obiektów z danymi. */
export class ObjectBuilder<T extends object> implements Builder<T> {
  readonly #options: ObjectBuilderOptions<T>;
  #draft: Partial<T>;

  constructor(options: ObjectBuilderOptions<T> = {}) {
    this.#options = options;
    this.#draft = { ...options.defaults };
  }

  set<K extends keyof T>(key: K, value: T[K]): this {
    this.#draft[key] = value;
    return this;
  }

  merge(values: Partial<T>): this {
    Object.assign(this.#draft, values);
    return this;
  }

  get<K extends keyof T>(key: K): T[K] | undefined {
    return this.#draft[key];
  }

  reset(): this {
    this.#draft = { ...this.#options.defaults };
    return this;
  }

  /** Za każdym razem zwraca nowy obiekt. Z buildera można dalej korzystać. */
  build(): T {
    const missing = (this.#options.required ?? []).filter((key) => this.#draft[key] === undefined);
    if (missing.length > 0) {
      throw new Error(`Missing required field(s): ${missing.map(String).join(', ')}`);
    }
    const result = { ...this.#draft } as T;
    this.#options.validate?.(result);
    return result;
  }
}

/** Przepis: sekwencja kroków buildera do wielokrotnego użycia. */
export type Recipe<B> = (builder: B) => void;

/** Wykonuje przepisy na builderze: reset → kroki → build. */
export class Director<B extends Builder<unknown>> {
  #builder: B;

  constructor(builder: B) {
    this.#builder = builder;
  }

  setBuilder(builder: B): void {
    this.#builder = builder;
  }

  make(recipe: Recipe<B>): ReturnType<B['build']> {
    this.#builder.reset?.();
    recipe(this.#builder);
    return this.#builder.build() as ReturnType<B['build']>;
  }
}

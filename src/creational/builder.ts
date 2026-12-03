/**
 * Builder: construct a complex object step by step; the same construction
 * process (a {@link Director} recipe) can produce different representations.
 */

export interface Builder<T> {
  build(): T;
  reset?(): void;
}

export interface ObjectBuilderOptions<T> {
  /** Starting values; also restored by `reset()`. */
  defaults?: Partial<T>;
  /** Keys that must be set (not `undefined`) before `build()`. */
  required?: readonly (keyof T)[];
  /** Extra validation; throw to reject the built object. */
  validate?: (value: T) => void;
}

/** Generic fluent builder for plain data objects. */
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

  /** Returns a new object each time; the builder can keep being used afterwards. */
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

/** A reusable sequence of builder steps. */
export type Recipe<B> = (builder: B) => void;

/** Runs recipes against a builder: reset → steps → build. */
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

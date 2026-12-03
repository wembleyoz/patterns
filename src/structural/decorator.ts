/**
 * Decorator: attach new behaviour to an object or function by wrapping it in
 * another one with the same interface. Wrappers stack, and each stays small.
 */
import { stableKey } from '../shared/key.js';
import type { AnyFunction } from '../shared/types.js';

export type FunctionDecorator<F extends AnyFunction> = (fn: F) => F;

/**
 * Applies decorators to `fn`. The first decorator is the outermost layer:
 * `decorate(fn, a, b)` ≡ `a(b(fn))`.
 */
export function decorate<F extends AnyFunction>(fn: F, ...decorators: FunctionDecorator<F>[]): F {
  return decorators.reduceRight((wrapped, decorator) => decorator(wrapped), fn);
}

/** Runs `hook` with the arguments before every call. */
export function withBefore<F extends AnyFunction>(hook: (...args: Parameters<F>) => void): FunctionDecorator<F> {
  return (fn) =>
    function (this: unknown, ...args: Parameters<F>) {
      hook(...args);
      return fn.apply(this, args);
    } as F;
}

/** Runs `hook` with the result (and arguments) after every successful call. */
export function withAfter<F extends AnyFunction>(
  hook: (result: ReturnType<F>, args: Parameters<F>) => void,
): FunctionDecorator<F> {
  return (fn) =>
    function (this: unknown, ...args: Parameters<F>) {
      const result = fn.apply(this, args) as ReturnType<F>;
      hook(result, args);
      return result;
    } as F;
}

/**
 * Caches results by argument key (stable JSON by default). A rejected promise is
 * evicted, so a failed async call is retried next time instead of failing forever.
 */
export function withMemo<F extends AnyFunction>(
  keyOf: (...args: Parameters<F>) => string = (...args) => stableKey(args),
): FunctionDecorator<F> {
  return (fn) => {
    const cache = new Map<string, unknown>();
    return function (this: unknown, ...args: Parameters<F>) {
      const key = keyOf(...args);
      if (cache.has(key)) return cache.get(key);
      const result: unknown = fn.apply(this, args);
      cache.set(key, result);
      if (result instanceof Promise) result.catch(() => cache.delete(key));
      return result;
    } as F;
  };
}

export interface RetryOptions {
  /** Additional attempts after the first failure. Default 3. */
  retries?: number;
  /** Delay before attempt n (1-based) in ms, or a fixed number. Default 0. */
  delay?: number | ((attempt: number) => number);
  /** Return false to stop retrying for this error. */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

/** Retries an async function on rejection. */
export function withRetry<F extends (...args: never[]) => Promise<unknown>>(
  options: RetryOptions = {},
): FunctionDecorator<F> {
  const { retries = 3, delay = 0, shouldRetry = () => true } = options;
  return (fn) =>
    async function (this: unknown, ...args: Parameters<F>) {
      for (let attempt = 0; ; attempt++) {
        try {
          return await fn.apply(this, args);
        } catch (error) {
          if (attempt >= retries || !shouldRetry(error, attempt + 1)) throw error;
          const ms = typeof delay === 'function' ? delay(attempt + 1) : delay;
          if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
        }
      }
    } as F;
}

/**
 * Object decorator: returns an object that behaves like `wrappee` except for the
 * members returned by `overrides`, which receive the wrapped object to delegate to.
 * Decorators stack: `decorateObject(decorateObject(source, encrypt), compress)`.
 */
export function decorateObject<T extends object>(wrappee: T, overrides: (inner: T) => Partial<T>): T {
  const layer = overrides(wrappee) as Record<PropertyKey, unknown>;
  return new Proxy(wrappee, {
    get(target, property) {
      if (Object.prototype.hasOwnProperty.call(layer, property)) return layer[property];
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
    has(target, property) {
      return property in layer || Reflect.has(target, property);
    },
  });
}

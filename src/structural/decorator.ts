/**
 * Decorator (dekorator): dodaje zachowanie obiektowi albo funkcji przez opakowanie
 * w inny obiekt o tym samym interfejsie. Opakowania można nakładać, a każde jest małe.
 */
import { stableKey } from '../shared/key.js';
import type { AnyFunction } from '../shared/types.js';

export type FunctionDecorator<F extends AnyFunction> = (fn: F) => F;

/**
 * Nakłada dekoratory na `fn`. Pierwszy dekorator to warstwa zewnętrzna:
 * `decorate(fn, a, b)` ≡ `a(b(fn))`.
 */
export function decorate<F extends AnyFunction>(fn: F, ...decorators: FunctionDecorator<F>[]): F {
  return decorators.reduceRight((wrapped, decorator) => decorator(wrapped), fn);
}

/** Wywołuje `hook` z argumentami przed każdym wywołaniem. */
export function withBefore<F extends AnyFunction>(hook: (...args: Parameters<F>) => void): FunctionDecorator<F> {
  return (fn) =>
    function (this: unknown, ...args: Parameters<F>) {
      hook(...args);
      return fn.apply(this, args);
    } as F;
}

/** Wywołuje `hook` z wynikiem (i argumentami) po każdym udanym wywołaniu. */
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
 * Zapamiętuje wyniki według klucza z argumentów (domyślnie stabilny JSON).
 * Odrzucona obietnica jest usuwana z cache, więc nieudane wywołanie asynchroniczne
 * zostanie ponowione, zamiast zwracać ten sam błąd w nieskończoność.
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
  /** Liczba dodatkowych prób po pierwszym błędzie. Domyślnie 3. */
  retries?: number;
  /** Opóźnienie w ms przed n-tą ponowną próbą (od 1) albo stała liczba. Domyślnie 0. */
  delay?: number | ((attempt: number) => number);
  /** Zwróć false, żeby nie ponawiać przy tym błędzie. */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
}

/** Ponawia funkcję asynchroniczną, gdy obietnica zostanie odrzucona. */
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
 * Dekorator obiektu: zwraca obiekt działający jak `wrappee`, z wyjątkiem pól
 * zwróconych przez `overrides`. `overrides` dostaje opakowany obiekt, do którego
 * może delegować. Dekoratory można zagnieżdżać:
 * `decorateObject(decorateObject(source, encrypt), compress)`.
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

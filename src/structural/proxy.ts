/**
 * Proxy: a substitute that controls access to another object, e.g. lazy creation
 * (virtual proxy), access checks (protection proxy), caching, logging… The client
 * keeps using the same interface.
 */
import { stableKey } from '../shared/key.js';

type MethodKey<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

/**
 * Virtual proxy: the real object is created by `factory` on first use
 * (any property read, write or `in` check), not when the proxy is created.
 */
export function createVirtualProxy<T extends object>(factory: () => T): T {
  let instance: T | undefined;
  const real = (): T => (instance ??= factory());

  return new Proxy({} as T, {
    get(_target, property) {
      const target = real();
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
    set: (_target, property, value) => Reflect.set(real(), property, value),
    has: (_target, property) => Reflect.has(real(), property),
    ownKeys: () => Reflect.ownKeys(real()),
    getOwnPropertyDescriptor(_target, property) {
      const descriptor = Reflect.getOwnPropertyDescriptor(real(), property);
      // A proxy may not report a non-configurable property its own target lacks.
      return descriptor && { ...descriptor, configurable: true };
    },
    getPrototypeOf: () => Reflect.getPrototypeOf(real()),
  });
}

export interface CallHooks<T> {
  before?(method: MethodKey<T>, args: unknown[]): void;
  after?(method: MethodKey<T>, result: unknown, args: unknown[]): void;
  error?(method: MethodKey<T>, error: unknown, args: unknown[]): void;
}

/** Wraps every method call of `target` with hooks for logging, metrics or tracing. */
export function createInterceptor<T extends object>(target: T, hooks: CallHooks<T>): T {
  return wrapMethods(target, (method, fn) =>
    function (this: unknown, ...args: unknown[]) {
      hooks.before?.(method, args);
      try {
        const result = fn.apply(target, args);
        hooks.after?.(method, result, args);
        return result;
      } catch (error) {
        hooks.error?.(method, error, args);
        throw error;
      }
    },
  );
}

/** Thrown by a protection proxy when access is denied. */
export class AccessDeniedError extends Error {
  constructor(readonly property: PropertyKey, readonly operation: 'get' | 'set') {
    super(`Access denied: cannot ${operation} "${String(property)}"`);
    this.name = 'AccessDeniedError';
  }
}

/** Protection proxy: `canAccess` decides about every property read and write. */
export function createProtectionProxy<T extends object>(
  target: T,
  canAccess: (property: keyof T, operation: 'get' | 'set') => boolean,
): T {
  return new Proxy(target, {
    get(obj, property) {
      if (!canAccess(property as keyof T, 'get')) throw new AccessDeniedError(property, 'get');
      const value: unknown = Reflect.get(obj, property, obj);
      return typeof value === 'function' ? value.bind(obj) : value;
    },
    set(obj, property, value) {
      if (!canAccess(property as keyof T, 'set')) throw new AccessDeniedError(property, 'set');
      return Reflect.set(obj, property, value, obj);
    },
  });
}

export interface CachingProxyOptions<T> {
  /** Methods to cache; all methods when omitted. */
  methods?: readonly MethodKey<T>[];
  /** Cache key for a call; stable JSON of the arguments by default. */
  keyOf?: (method: MethodKey<T>, args: unknown[]) => string;
}

export interface CacheControl {
  clearCache(): void;
}

/**
 * Caching proxy: repeated calls with equal arguments return the stored result.
 * Rejected promises are evicted so the next call tries again.
 */
export function createCachingProxy<T extends object>(target: T, options: CachingProxyOptions<T> = {}): T & CacheControl {
  const { methods, keyOf = (_method, args) => stableKey(args) } = options;
  const caches = new Map<PropertyKey, Map<string, unknown>>();

  const control: CacheControl = { clearCache: () => caches.clear() };

  return wrapMethods(target, (method, fn) => {
    if (methods && !methods.includes(method)) return fn.bind(target);
    return (...args: unknown[]) => {
      let cache = caches.get(method);
      if (!cache) caches.set(method, (cache = new Map()));
      const key = keyOf(method, args);
      if (cache.has(key)) return cache.get(key);

      const result: unknown = fn.apply(target, args);
      cache.set(key, result);
      if (result instanceof Promise) result.catch(() => cache.delete(key));
      return result;
    };
  }, control) as T & CacheControl;
}

/**
 * Proxy that replaces each method with `wrap(method, original)`; wrappers are reused
 * per method. Members of `extras` are exposed on top of the target.
 */
function wrapMethods<T extends object>(
  target: T,
  wrap: (method: MethodKey<T>, fn: (...args: unknown[]) => unknown) => (...args: unknown[]) => unknown,
  extras: object = {},
): T {
  const wrapped = new Map<PropertyKey, { original: unknown; wrapper: unknown }>();
  return new Proxy(target, {
    get(obj, property) {
      if (Object.prototype.hasOwnProperty.call(extras, property)) return Reflect.get(extras, property);
      const value: unknown = Reflect.get(obj, property, obj);
      if (typeof value !== 'function' || property === 'constructor') return value;
      const cached = wrapped.get(property);
      if (cached?.original === value) return cached.wrapper;
      const wrapper = wrap(property as MethodKey<T>, value as (...args: unknown[]) => unknown);
      wrapped.set(property, { original: value, wrapper });
      return wrapper;
    },
  });
}

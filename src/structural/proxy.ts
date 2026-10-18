/**
 * Proxy (pełnomocnik): obiekt zastępczy, który kontroluje dostęp do innego obiektu.
 * Może go tworzyć leniwie (proxy wirtualne), sprawdzać uprawnienia (proxy ochronne),
 * zapamiętywać wyniki albo logować wywołania. Klient używa tego samego interfejsu.
 */
import { stableKey } from '../shared/key.js';

type MethodKey<T> = { [K in keyof T]: T[K] extends (...args: never[]) => unknown ? K : never }[keyof T];

/**
 * Proxy wirtualne: prawdziwy obiekt tworzy `factory` przy pierwszym użyciu
 * (odczyt lub zapis pola, sprawdzenie `in`), a nie w chwili tworzenia proxy.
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
      // Proxy nie może zgłosić niekonfigurowalnego pola, którego nie ma jego cel.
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

/** Otacza każde wywołanie metody `target` hookami: logowanie, metryki, tracing. */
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

/** Rzucany przez proxy ochronne przy odmowie dostępu. */
export class AccessDeniedError extends Error {
  constructor(readonly property: PropertyKey, readonly operation: 'get' | 'set') {
    super(`Access denied: cannot ${operation} "${String(property)}"`);
    this.name = 'AccessDeniedError';
  }
}

/** Proxy ochronne: `canAccess` decyduje o każdym odczycie i zapisie pola. */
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
  /** Metody do buforowania. Gdy pominięte, wszystkie metody. */
  methods?: readonly MethodKey<T>[];
  /** Klucz cache dla wywołania. Domyślnie stabilny JSON argumentów. */
  keyOf?: (method: MethodKey<T>, args: unknown[]) => string;
}

export interface CacheControl {
  clearCache(): void;
}

/**
 * Proxy buforujące: ponowne wywołania z równymi argumentami zwracają zapamiętany
 * wynik. Odrzucone obietnice są usuwane, więc następne wywołanie próbuje ponownie.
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
 * Proxy zastępujące każdą metodę wynikiem `wrap(method, original)`. Opakowania są
 * tworzone raz na metodę. Pola z `extras` są dostępne dodatkowo, ponad celem.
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

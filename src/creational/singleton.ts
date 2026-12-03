/**
 * Singleton: one shared instance with a global access point, created lazily on
 * first use. Function-based so it works for any value, not only classes, and
 * resettable so tests stay isolated.
 */

export interface Singleton<T> {
  (): T;
  /** Whether the instance has been created. */
  readonly initialized: boolean;
  /** Drops the instance; the next call creates a new one. */
  reset(): void;
}

/** `const getConfig = singleton(() => loadConfig()); getConfig() === getConfig()`. */
export function singleton<T>(factory: () => T): Singleton<T> {
  let created = false;
  let instance: T | undefined;

  const get = (() => {
    if (!created) {
      instance = factory();
      created = true;
    }
    return instance as T;
  }) as Singleton<T>;

  return Object.defineProperties(get, {
    initialized: { get: () => created },
    reset: {
      value: () => {
        created = false;
        instance = undefined;
      },
    },
  });
}

/**
 * Async variant: concurrent callers share one in-flight initialisation. A failed
 * initialisation is not cached, so the next call retries.
 */
export function asyncSingleton<T>(factory: () => Promise<T>): Singleton<Promise<T>> {
  let pending: Promise<T> | undefined;

  const get = (() => {
    pending ??= new Promise<T>((resolve) => resolve(factory())).catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
    return pending;
  }) as Singleton<Promise<T>>;

  return Object.defineProperties(get, {
    initialized: { get: () => pending !== undefined },
    reset: {
      value: () => {
        pending = undefined;
      },
    },
  });
}

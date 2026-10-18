/**
 * Singleton: jedna wspólna instancja z globalnym punktem dostępu, tworzona leniwie
 * przy pierwszym użyciu. Oparty na funkcjach, więc działa z dowolną wartością, nie
 * tylko z klasami. Można go zresetować, dzięki czemu testy są od siebie niezależne.
 */

export interface Singleton<T> {
  (): T;
  /** Czy instancja została już utworzona. */
  readonly initialized: boolean;
  /** Usuwa instancję. Następne wywołanie utworzy nową. */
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
 * Wariant asynchroniczny: równoległe wywołania czekają na jedną, trwającą
 * inicjalizację. Nieudana inicjalizacja nie jest zapamiętywana, więc następne
 * wywołanie spróbuje ponownie.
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

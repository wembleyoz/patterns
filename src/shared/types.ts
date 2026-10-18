/** Dowolna funkcja. Używana tam, gdzie wzorzec opakowuje funkcje użytkownika. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyFunction = (...args: any[]) => any;

/** Mapa: nazwa zdarzenia → typ danych, np. `{ saved: { id: string }; closed: void }`. */
export type EventMap = Record<string, unknown>;

/** Argumenty z danymi zdarzenia. Zdarzenia typu `void` nie przyjmują danych. */
export type PayloadArgs<E extends EventMap, K extends keyof E> = [E[K]] extends [void] ? [] : [payload: E[K]];

/** Funkcja zwracana przez każde `subscribe` i `on`. Usuwa subskrypcję. */
export type Unsubscribe = () => void;

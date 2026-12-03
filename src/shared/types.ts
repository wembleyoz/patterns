/** Any callable. Used where a pattern wraps arbitrary user functions. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyFunction = (...args: any[]) => any;

/** Map of event name → payload type, e.g. `{ saved: { id: string }; closed: void }`. */
export type EventMap = Record<string, unknown>;

/** Arguments that carry an event payload; events typed as `void` take no payload. */
export type PayloadArgs<E extends EventMap, K extends keyof E> = [E[K]] extends [void] ? [] : [payload: E[K]];

/** Function returned by every `subscribe` / `on` call; removes the subscription. */
export type Unsubscribe = () => void;

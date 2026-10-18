/**
 * Mediator: komponenty nie rozmawiają ze sobą bezpośrednio, tylko zgłaszają
 * zdarzenia mediatorowi, który decyduje, kto zareaguje. Komponenty stają się
 * niezależne, a logika współpracy jest w jednym miejscu (np. okno dialogowe
 * koordynujące swoje pola).
 */
import type { EventMap, PayloadArgs, Unsubscribe } from '../shared/types.js';

export type { EventMap, PayloadArgs, Unsubscribe };

export type MediatorHandler<Payload> = (payload: Payload, sender: unknown) => void;

export class Mediator<E extends EventMap> {
  readonly #handlers = new Map<keyof E, Set<MediatorHandler<never>>>();

  /** Rejestruje reakcję na zdarzenie od dowolnego komponentu. */
  on<K extends keyof E>(event: K, handler: MediatorHandler<E[K]>): Unsubscribe {
    let handlers = this.#handlers.get(event);
    if (!handlers) this.#handlers.set(event, (handlers = new Set()));
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  /** Wywoływane przez komponenty: „to mi się właśnie przydarzyło”. */
  notify<K extends keyof E>(sender: unknown, event: K, ...payload: PayloadArgs<E, K>): void {
    const handlers = this.#handlers.get(event);
    if (!handlers) return;
    for (const handler of [...handlers]) (handler as MediatorHandler<unknown>)(payload[0], sender);
  }
}

/** Baza komponentów, które zgłaszają zdarzenia mediatorowi zamiast wołać się nawzajem. */
export abstract class Colleague<E extends EventMap> {
  protected mediator: Mediator<E> | undefined;

  constructor(mediator?: Mediator<E>) {
    this.mediator = mediator;
  }

  setMediator(mediator: Mediator<E>): void {
    this.mediator = mediator;
  }

  protected notify<K extends keyof E>(event: K, ...payload: PayloadArgs<E, K>): void {
    this.mediator?.notify(this, event, ...payload);
  }
}

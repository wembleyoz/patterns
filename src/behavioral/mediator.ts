/**
 * Mediator: components stop talking to each other directly and instead notify a
 * mediator, which decides who reacts. Components become independent and reusable;
 * the interaction logic lives in one place (e.g. a dialog coordinating its fields).
 */
import type { EventMap, PayloadArgs, Unsubscribe } from '../shared/types.js';

export type { EventMap, PayloadArgs, Unsubscribe };

export type MediatorHandler<Payload> = (payload: Payload, sender: unknown) => void;

export class Mediator<E extends EventMap> {
  readonly #handlers = new Map<keyof E, Set<MediatorHandler<never>>>();

  /** Registers a reaction to an event coming from any component. */
  on<K extends keyof E>(event: K, handler: MediatorHandler<E[K]>): Unsubscribe {
    let handlers = this.#handlers.get(event);
    if (!handlers) this.#handlers.set(event, (handlers = new Set()));
    handlers.add(handler);
    return () => handlers.delete(handler);
  }

  /** Called by components: "this happened to me". */
  notify<K extends keyof E>(sender: unknown, event: K, ...payload: PayloadArgs<E, K>): void {
    const handlers = this.#handlers.get(event);
    if (!handlers) return;
    for (const handler of [...handlers]) (handler as MediatorHandler<unknown>)(payload[0], sender);
  }
}

/** Base for components that report to a mediator instead of calling each other. */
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

/**
 * State (stan): obiekt zmienia zachowanie, gdy zmienia się jego stan wewnętrzny,
 * jakby zmienił klasę. Dwa warianty:
 *
 * - {@link StateContext} + {@link State}: forma klasyczna. Każdy stan to klasa
 *   z zachowaniem kontekstu, która sama decyduje o następnym przejściu.
 * - {@link StateMachine}: deklaratywna maszyna stanów (stany, zdarzenia, warunki,
 *   akcje) na sytuacje, w których przejścia są danymi, a nie zachowaniem.
 */
import type { Unsubscribe } from '../shared/types.js';

// ── forma klasyczna ────────────────────────────────────────────────────────

/** Klasa bazowa stanów. `this.context` to obiekt, do którego stan należy. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export abstract class State<C extends StateContext<any>> {
  #context: C | undefined;

  protected get context(): C {
    if (!this.#context) throw new Error(`${this.constructor.name} is not attached to a context`);
    return this.#context;
  }

  /** Wywoływane przez kontekst. Nie trzeba go wołać samodzielnie. */
  setContext(context: C): void {
    this.#context = context;
  }

  /** Uruchamiane po przejściu kontekstu do tego stanu. */
  onEnter?(): void;
  /** Uruchamiane przed opuszczeniem tego stanu przez kontekst. */
  onExit?(): void;
}

/**
 * Klasa bazowa obiektu, którego zachowanie zależy od stanu. Metody zależne od
 * stanu deleguj do `this.state`.
 *
 * `onEnter` stanu początkowego nie jest wołane w konstruktorze, bo pola podklasy
 * nie są wtedy jeszcze zainicjalizowane. Jeśli go potrzebujesz, wywołaj `start()`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export abstract class StateContext<S extends State<any>> {
  #state: S;

  constructor(initial: S) {
    this.#state = initial;
    initial.setContext(this);
  }

  get state(): S {
    return this.#state;
  }

  transitionTo(next: S): void {
    this.#state.onExit?.();
    next.setContext(this);
    this.#state = next;
    next.onEnter?.();
  }

  /** Uruchamia `onEnter` stanu początkowego. */
  start(): this {
    this.#state.onEnter?.();
    return this;
  }
}

// ── maszyna stanów ─────────────────────────────────────────────────────────

export interface Transition<S extends string, C> {
  target: S;
  /** Przejście następuje tylko wtedy, gdy warunek zwróci true. */
  guard?: (context: C) => boolean;
  /** Wykonywana między `onExit` starego stanu a `onEnter` nowego. */
  action?: (context: C) => void;
}

export interface StateConfig<S extends string, E extends string, C> {
  on?: { readonly [K in E]?: S | Transition<S, C> | readonly Transition<S, C>[] };
  onEnter?: (context: C) => void;
  onExit?: (context: C) => void;
}

export interface StateMachineConfig<S extends string, E extends string, C = undefined> {
  initial: S;
  context?: C;
  states: { readonly [K in S]: StateConfig<S, E, C> };
}

export type TransitionListener<S extends string, E extends string> = (state: S, previous: S, event: E) => void;

/**
 * ```ts
 * const light = new StateMachine<'green' | 'yellow' | 'red', 'NEXT'>({
 *   initial: 'green',
 *   states: {
 *     green: { on: { NEXT: 'yellow' } },
 *     yellow: { on: { NEXT: 'red' } },
 *     red: { on: { NEXT: 'green' } },
 *   },
 * });
 * light.send('NEXT'); // 'yellow'
 * ```
 */
export class StateMachine<S extends string, E extends string, C = undefined> {
  readonly #config: StateMachineConfig<S, E, C>;
  readonly #listeners = new Set<TransitionListener<S, E>>();
  readonly #context: C;
  #state: S;

  constructor(config: StateMachineConfig<S, E, C>) {
    if (!(config.initial in config.states)) throw new Error(`Unknown initial state "${config.initial}"`);
    this.#config = config;
    this.#context = config.context as C;
    this.#state = config.initial;
  }

  get state(): S {
    return this.#state;
  }

  get context(): C {
    return this.#context;
  }

  matches(...states: S[]): boolean {
    return states.includes(this.#state);
  }

  /** Czy `event` spowodowałoby przejście z bieżącego stanu. */
  can(event: E): boolean {
    return this.#resolve(event) !== undefined;
  }

  /** Zdarzenia z przejściem zdefiniowanym dla bieżącego stanu (bez sprawdzania warunków). */
  events(): E[] {
    return Object.keys(this.#config.states[this.#state].on ?? {}) as E[];
  }

  /** Wysyła zdarzenie. Zwraca `true`, gdy nastąpiło przejście, i `false`, gdy zdarzenie zignorowano. */
  send(event: E): boolean {
    const transition = this.#resolve(event);
    if (!transition) return false;

    const previous = this.#state;
    const context = this.#context;
    this.#config.states[previous].onExit?.(context);
    transition.action?.(context);
    this.#state = transition.target;
    this.#config.states[transition.target].onEnter?.(context);
    for (const listener of [...this.#listeners]) listener(transition.target, previous, event);
    return true;
  }

  subscribe(listener: TransitionListener<S, E>): Unsubscribe {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #resolve(event: E): Transition<S, C> | undefined {
    const definition = this.#config.states[this.#state].on?.[event];
    if (definition === undefined) return undefined;
    const candidates: readonly (S | Transition<S, C>)[] = Array.isArray(definition) ? definition : [definition];
    for (const candidate of candidates) {
      const transition = typeof candidate === 'string' ? { target: candidate } : candidate;
      if (!transition.guard || transition.guard(this.#context)) return transition;
    }
    return undefined;
  }
}

/** To samo co `new StateMachine(config)`. Czytelniejsze przy wnioskowaniu typów. */
export function createStateMachine<S extends string, E extends string, C = undefined>(
  config: StateMachineConfig<S, E, C>,
): StateMachine<S, E, C> {
  return new StateMachine(config);
}

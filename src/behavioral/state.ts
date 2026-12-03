/**
 * State: an object changes its behaviour when its internal state changes, as if
 * it changed its class. Two flavours:
 *
 * - {@link StateContext} + {@link State}: the classic form; each state is a class
 *   implementing the context's behaviour and deciding the next transition.
 * - {@link StateMachine}: a declarative finite-state machine (states, events,
 *   guards, actions) for when transitions are data rather than behaviour.
 */
import type { Unsubscribe } from '../shared/types.js';

// ── classic form ───────────────────────────────────────────────────────────

/** Base class for states. `this.context` is the object the state belongs to. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export abstract class State<C extends StateContext<any>> {
  #context: C | undefined;

  protected get context(): C {
    if (!this.#context) throw new Error(`${this.constructor.name} is not attached to a context`);
    return this.#context;
  }

  /** Called by the context; there is no need to call it yourself. */
  setContext(context: C): void {
    this.#context = context;
  }

  /** Runs after the context switches to this state. */
  onEnter?(): void;
  /** Runs before the context switches away from this state. */
  onExit?(): void;
}

/**
 * Base class for the object whose behaviour depends on its state. Delegate
 * state-dependent methods to `this.state`.
 *
 * The initial state's `onEnter` is not called from the constructor (subclass fields
 * are not initialised yet at that point); call `start()` if you need it.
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

  /** Runs the initial state's `onEnter`. */
  start(): this {
    this.#state.onEnter?.();
    return this;
  }
}

// ── finite-state machine ───────────────────────────────────────────────────

export interface Transition<S extends string, C> {
  target: S;
  /** Transition is taken only when the guard returns true. */
  guard?: (context: C) => boolean;
  /** Runs between the old state's `onExit` and the new state's `onEnter`. */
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

  /** Whether `event` would cause a transition from the current state. */
  can(event: E): boolean {
    return this.#resolve(event) !== undefined;
  }

  /** Events that have a transition defined from the current state (guards not checked). */
  events(): E[] {
    return Object.keys(this.#config.states[this.#state].on ?? {}) as E[];
  }

  /** Sends an event. Returns `true` if a transition happened, `false` if it was ignored. */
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

/** Same as `new StateMachine(config)`; reads well when generics are inferred. */
export function createStateMachine<S extends string, E extends string, C = undefined>(
  config: StateMachineConfig<S, E, C>,
): StateMachine<S, E, C> {
  return new StateMachine(config);
}

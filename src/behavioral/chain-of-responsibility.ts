/**
 * Chain of Responsibility: pass a request along a chain of handlers; each one
 * either handles it or passes it to the next. Sender and receivers stay decoupled
 * and the chain can be reassembled at runtime (auth → validation → cache → app).
 */

export interface Handler<Request, Response> {
  /** Links the next handler and returns it, so chains read `a.setNext(b).setNext(c)`. */
  setNext<H extends Handler<Request, Response>>(handler: H): H;
  handle(request: Request): Response;
}

/** Thrown when a request reaches the end of a chain without being handled. */
export class UnhandledRequestError extends Error {
  constructor(readonly request: unknown) {
    super('Request was not handled by any handler in the chain');
    this.name = 'UnhandledRequestError';
  }
}

/**
 * Class-style handler. Override `handle`, deal with the request when you can and
 * call `super.handle(request)` to pass it on. Override `unhandled` to return a
 * default instead of throwing at the end of the chain.
 */
export abstract class AbstractHandler<Request, Response> implements Handler<Request, Response> {
  #next: Handler<Request, Response> | undefined;

  setNext<H extends Handler<Request, Response>>(handler: H): H {
    this.#next = handler;
    return handler;
  }

  handle(request: Request): Response {
    return this.#next ? this.#next.handle(request) : this.unhandled(request);
  }

  protected unhandled(request: Request): Response {
    throw new UnhandledRequestError(request);
  }
}

/** Function-style handler: return a response or delegate with `next(request)`. */
export type Middleware<Request, Response> = (request: Request, next: (request: Request) => Response) => Response;

/**
 * Composes middlewares into one function. `fallback` answers requests no
 * middleware handled; without it such requests throw {@link UnhandledRequestError}.
 * Works for async chains too: just use a `Promise` response type.
 */
export function createChain<Request, Response>(
  middlewares: readonly Middleware<Request, Response>[],
  fallback: (request: Request) => Response = (request) => {
    throw new UnhandledRequestError(request);
  },
): (request: Request) => Response {
  const dispatch = (index: number, request: Request): Response => {
    const middleware = middlewares[index];
    return middleware ? middleware(request, (next) => dispatch(index + 1, next)) : fallback(request);
  };
  return (request) => dispatch(0, request);
}

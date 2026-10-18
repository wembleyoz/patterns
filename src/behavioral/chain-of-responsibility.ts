/**
 * Chain of Responsibility (łańcuch zobowiązań): żądanie wędruje wzdłuż łańcucha
 * obiektów obsługujących. Każdy albo je obsługuje, albo przekazuje dalej. Nadawca
 * nie zależy od odbiorców, a łańcuch można składać w trakcie działania
 * (uwierzytelnienie → walidacja → cache → aplikacja).
 */

export interface Handler<Request, Response> {
  /** Podłącza następny handler i go zwraca, więc łańcuch czyta się `a.setNext(b).setNext(c)`. */
  setNext<H extends Handler<Request, Response>>(handler: H): H;
  handle(request: Request): Response;
}

/** Rzucany, gdy żądanie dojdzie do końca łańcucha nieobsłużone. */
export class UnhandledRequestError extends Error {
  constructor(readonly request: unknown) {
    super('Request was not handled by any handler in the chain');
    this.name = 'UnhandledRequestError';
  }
}

/**
 * Handler w stylu klasowym. Nadpisz `handle`, obsłuż żądanie, jeśli potrafisz,
 * a jeśli nie, przekaż je dalej przez `super.handle(request)`. Nadpisz `unhandled`,
 * żeby na końcu łańcucha zwrócić wartość domyślną zamiast rzucać błąd.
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

/** Handler funkcyjny: zwróć odpowiedź albo przekaż żądanie dalej przez `next(request)`. */
export type Middleware<Request, Response> = (request: Request, next: (request: Request) => Response) => Response;

/**
 * Składa middleware w jedną funkcję. `fallback` odpowiada na żądania, których nikt
 * nie obsłużył. Bez niego takie żądania rzucają {@link UnhandledRequestError}.
 * Działa też dla łańcuchów asynchronicznych: wystarczy `Promise` jako typ odpowiedzi.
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

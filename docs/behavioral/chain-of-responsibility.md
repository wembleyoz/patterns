# Chain of Responsibility (Łańcuch zobowiązań)

> Przekazuje żądanie wzdłuż łańcucha obiektów obsługujących. Każdy z nich albo
> obsługuje żądanie, albo przekazuje je dalej.

**Import:** `@wembleyoz/patterns/chain-of-responsibility` · **Kategoria:** behawioralne

## Po ludzku

Dzwonisz na infolinię. Najpierw odbiera automat, który załatwia proste sprawy. Jeśli nie da rady, przełącza cię do konsultanta, a jeśli konsultant też nie umie pomóc, do specjalisty. Każdy w tym łańcuchu albo załatwia sprawę, albo przekazuje ją dalej. Łańcuch zobowiązań działa tak samo: zgłoszenie przechodzi przez kolejne okienka, aż któreś się nim zajmie. Kolejność i liczbę okienek łatwo zmienić.

## Problem

Zanim endpoint usunie użytkownika, trzeba sprawdzić limit żądań, uwierzytelnienie i
uprawnienia administratora. Jeśli wszystkie warunki trafią do jednej metody, rośnie
ona z każdym nowym wymaganiem. Tych samych sprawdzeń nie da się też użyć w innym
endpoincie w innej kolejności.

## Rozwiązanie

Każde sprawdzenie to osobny obiekt (handler) z jedną odpowiedzialnością. Handlery
łączymy w łańcuch. Każdy może zakończyć przetwarzanie, zwracając odpowiedź, albo
przekazać żądanie następnemu. Łańcuch można składać inaczej dla każdego przypadku.

## API

| Element | Opis |
|---|---|
| `AbstractHandler<Req, Res>` | Klasa bazowa. Nadpisz `handle`, a żeby przekazać żądanie dalej, wołaj `super.handle(request)`. `setNext(h)` zwraca `h`, więc łańcuch czyta się jak `a.setNext(b).setNext(c)`. |
| `unhandled(request)` | Wywoływana na końcu łańcucha. Domyślnie rzuca `UnhandledRequestError`, ale możesz ją nadpisać i zwrócić wartość domyślną. |
| `createChain(middlewares, fallback?)` | Wersja funkcyjna w stylu middleware: `(request, next) => response`. `next` może przekazać *zmienione* żądanie. |
| `Middleware<Req, Res>` | Typ ogniwa funkcyjnego. Dla łańcuchów asynchronicznych użyj `Promise` jako `Res`. |

## Przykład: zabezpieczenia endpointu

```ts
import { AbstractHandler } from '@wembleyoz/patterns/chain-of-responsibility';

type ApiRequest = { ip: string; user?: { name: string; role: 'user' | 'admin' } };
type ApiResponse = { status: number; message: string };

class RateLimit extends AbstractHandler<ApiRequest, ApiResponse> {
  readonly #hits = new Map<string, number>();

  constructor(private readonly limit: number) {
    super();
  }

  override handle(request: ApiRequest): ApiResponse {
    const hits = (this.#hits.get(request.ip) ?? 0) + 1;
    this.#hits.set(request.ip, hits);
    if (hits > this.limit) return { status: 429, message: 'Za dużo żądań' };
    return super.handle(request);
  }
}

class Authentication extends AbstractHandler<ApiRequest, ApiResponse> {
  override handle(request: ApiRequest): ApiResponse {
    if (!request.user) return { status: 401, message: 'Zaloguj się' };
    return super.handle(request);
  }
}

class AdminOnly extends AbstractHandler<ApiRequest, ApiResponse> {
  override handle(request: ApiRequest): ApiResponse {
    if (request.user?.role !== 'admin') return { status: 403, message: 'Brak uprawnień' };
    return super.handle(request);
  }
}

class DeleteUserEndpoint extends AbstractHandler<ApiRequest, ApiResponse> {
  override handle(): ApiResponse {
    return { status: 200, message: 'Użytkownik usunięty' };
  }
}

const deleteUser = new RateLimit(100);
deleteUser.setNext(new Authentication()).setNext(new AdminOnly()).setNext(new DeleteUserEndpoint());

console.log(deleteUser.handle({ ip: '10.0.0.1' })); // 401 Zaloguj się
console.log(deleteUser.handle({ ip: '10.0.0.1', user: { name: 'Ola', role: 'user' } })); // 403
console.log(deleteUser.handle({ ip: '10.0.0.1', user: { name: 'Szef', role: 'admin' } })); // 200
```

## Przykład: akceptacja wydatków według progów

Klasyczny łańcuch eskalacji: każdy poziom akceptuje kwoty do swojego limitu.
Wszystko powyżej trafia do zarządu.

```ts
import { createChain, type Middleware } from '@wembleyoz/patterns/chain-of-responsibility';

type Expense = { amount: number; purpose: string };
type Decision = { approvedBy: string };

const approver =
  (role: string, limit: number): Middleware<Expense, Decision> =>
  (expense, next) =>
    expense.amount <= limit ? { approvedBy: role } : next(expense);

const approve = createChain(
  [approver('Lider zespołu', 1_000), approver('Kierownik działu', 10_000), approver('Dyrektor finansowy', 100_000)],
  () => ({ approvedBy: 'Zarząd' }),
);

console.log(approve({ amount: 450, purpose: 'książki' })); // { approvedBy: 'Lider zespołu' }
console.log(approve({ amount: 25_000, purpose: 'licencje' })); // { approvedBy: 'Dyrektor finansowy' }
console.log(approve({ amount: 250_000, purpose: 'serwerownia' })); // { approvedBy: 'Zarząd' }
```

## Przykład: asynchroniczne middleware HTTP

Ogniwo może działać *przed* i *po* następnych (pomiar czasu), przerwać łańcuch
(cache) albo zmienić żądanie (dodanie nagłówka).

```ts
import { createChain, type Middleware } from '@wembleyoz/patterns/chain-of-responsibility';
import { randomUUID } from 'node:crypto';

type HttpRequest = { path: string; headers: Record<string, string> };
type HttpResponse = { status: number; body: string };
type Http = Middleware<HttpRequest, Promise<HttpResponse>>;

const timing: Http = async (req, next) => {
  const start = performance.now();
  const res = await next(req);
  console.log(`${req.path} → ${res.status} (${(performance.now() - start).toFixed(1)} ms)`);
  return res;
};

const requestId: Http = (req, next) => next({ ...req, headers: { ...req.headers, 'x-request-id': randomUUID() } });

const pageCache = new Map<string, HttpResponse>();
const cache: Http = async (req, next) => {
  const cached = pageCache.get(req.path);
  if (cached) return cached; // przerwanie łańcucha
  const res = await next(req);
  if (res.status === 200) pageCache.set(req.path, res);
  return res;
};

const handle = createChain([timing, requestId, cache], async (req) => ({
  status: 200,
  body: `Strona ${req.path}, żądanie ${req.headers['x-request-id']}`,
}));

await handle({ path: '/produkty', headers: {} }); // wygenerowana
await handle({ path: '/produkty', headers: {} }); // z cache
```

## Przypadki użycia

- **Middleware HTTP:** Express, Koa, Fastify. Autoryzacja, logowanie, CORS,
  kompresja.
- **Walidacja:** kolejne reguły sprawdzające dane formularza lub żądania.
- **Procesy akceptacji:** wydatki, urlopy, zamówienia z progami kwotowymi.
- **Obsługa zdarzeń w UI:** propagacja (bubbling) od elementu do rodziców.
- **Wsparcie klienta:** eskalacja zgłoszeń z poziomu 1 do 2 i 3.
- **Rabaty:** kolejne reguły promocji sprawdzane po kolei.

## Kiedy nie stosować

Gdy każde żądanie zawsze przechodzi przez wszystkie kroki i żaden nie może przerwać
przetwarzania. Wtedy prościej zrobić zwykłą listę kroków albo użyć
[Template Method](template-method.md). Trzeba też pamiętać, że żądanie może dojść
do końca łańcucha nieobsłużone, więc zawsze zdefiniuj `fallback` albo `unhandled`.

## Powiązane wzorce

- [Decorator](../structural/decorator.md) ma podobną budowę, ale dekorator nie
  przerywa przepływu. Każda warstwa zawsze woła następną.
- [Command](command.md): żądania przekazywane łańcuchem często są obiektami poleceń.
- [Composite](../structural/composite.md): łańcuchem może być ścieżka od liścia do
  korzenia drzewa.
- [Mediator](mediator.md) i [Observer](observer.md) to inne sposoby łączenia
  nadawcy z odbiorcami.

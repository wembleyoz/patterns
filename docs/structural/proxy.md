# Proxy (Pełnomocnik)

> Obiekt zastępczy kontroluje dostęp do innego obiektu: tworzy go leniwie, sprawdza
> uprawnienia, zapamiętuje wyniki albo loguje wywołania. Klient nadal korzysta z tego
> samego interfejsu.

**Import:** `@wembleyoz/patterns/proxy` · **Kategoria:** strukturalne

## Po ludzku

Karta płatnicza zastępuje twoje konto w banku. Sklep przyjmuje ją jak gotówkę, ale po drodze karta sprawdza PIN, limity i dostępne środki, a pieniądze ruszają się dopiero wtedy, gdy trzeba. Pełnomocnik w programie to taki zastępca: wygląda i działa jak oryginał, ale po drodze może sprawdzić uprawnienia, zapamiętać wynik albo odłożyć kosztowne przygotowania do chwili, gdy będą naprawdę potrzebne.

## Problem

Klient API serwisu wideo jest kosztowny: każde wywołanie to żądanie sieciowe, często
o te same dane. Inny obiekt długo się inicjalizuje, a w wielu uruchomieniach w ogóle
nie jest potrzebny. Jeszcze inny powinien być dostępny tylko dla administratorów.
Nie chcemy zmieniać tych klas, często nawet nie możemy.

## Rozwiązanie

Proxy ma dokładnie ten sam interfejs co oryginał, więc klient nie zauważa różnicy.
W środku decyduje, czy, kiedy i jak przekazać wywołanie dalej. `@wembleyoz/patterns`
korzysta z natywnego `Proxy` z JavaScriptu, dzięki czemu działa z dowolnym
obiektem, bez pisania klas opakowujących.

## API

| Funkcja | Rodzaj | Opis |
|---|---|---|
| `createVirtualProxy(factory)` | wirtualne | Obiekt powstaje dopiero przy pierwszym użyciu. |
| `createCachingProxy(obj, { methods?, keyOf? })` | buforujące | Wyniki metod są zapamiętywane po argumentach, a odrzucone obietnice usuwane. `clearCache()` czyści pamięć. |
| `createProtectionProxy(obj, canAccess)` | ochronne | `canAccess(property, 'get' \| 'set')` decyduje o każdym dostępie, a odmowa rzuca `AccessDeniedError`. |
| `createInterceptor(obj, { before, after, error })` | logujące | Hooki wokół każdego wywołania metody. |

## Przykład: leniwa inicjalizacja (proxy wirtualne)

```ts
import { createVirtualProxy } from '@wembleyoz/patterns/proxy';

class PdfRenderer {
  constructor() {
    console.log('Ładuję fonty i silnik renderujący…'); // kosztowne
  }
  render(html: string): string {
    return `PDF (${html.length} znaków HTML)`;
  }
}

const renderer = createVirtualProxy(() => new PdfRenderer());
// Na razie nic się nie dzieje, więc aplikacja startuje szybko.

console.log(renderer.render('<h1>Faktura</h1>')); // dopiero teraz powstaje PdfRenderer
console.log(renderer instanceof PdfRenderer); // true
```

## Przykład: cache zapytań do API (proxy buforujące)

```ts
import { createCachingProxy } from '@wembleyoz/patterns/proxy';

class GithubClient {
  async getRepo(owner: string, name: string): Promise<{ stargazers_count: number }> {
    const response = await fetch(`https://api.github.com/repos/${owner}/${name}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as { stargazers_count: number };
  }

  async starRepo(owner: string, name: string): Promise<void> {
    await fetch(`https://api.github.com/user/starred/${owner}/${name}`, { method: 'PUT' });
  }
}

// Cache'ujemy tylko odczyty. Operacje zmieniające stan muszą trafiać do API zawsze.
const github = createCachingProxy(new GithubClient(), { methods: ['getRepo'] });

await github.getRepo('microsoft', 'typescript'); // żądanie HTTP
await github.getRepo('microsoft', 'typescript'); // z cache
await github.starRepo('microsoft', 'typescript'); // zawsze do API

github.clearCache(); // np. po otrzymaniu webhooka o zmianie
```

## Przykład: uprawnienia według roli (proxy ochronne)

```ts
import { AccessDeniedError, createProtectionProxy } from '@wembleyoz/patterns/proxy';

class DocumentService {
  read(id: string): string {
    return `Treść dokumentu ${id}`;
  }
  update(id: string, content: string): string {
    return `Zapisano ${id} (${content.length} znaków)`;
  }
  remove(id: string): string {
    return `Usunięto ${id}`;
  }
}

type Role = 'viewer' | 'editor' | 'admin';
const allowed: Record<Role, (keyof DocumentService)[]> = {
  viewer: ['read'],
  editor: ['read', 'update'],
  admin: ['read', 'update', 'remove'],
};

function documentsFor(role: Role): DocumentService {
  return createProtectionProxy(new DocumentService(), (method) => allowed[role].includes(method));
}

const docs = documentsFor('editor');
console.log(docs.update('umowa-7', 'Nowa treść')); // OK

try {
  docs.remove('umowa-7');
} catch (error) {
  if (error instanceof AccessDeniedError) console.log(`Brak uprawnień do: ${String(error.property)}`);
}
```

## Przykład: pomiar czasu wywołań (proxy logujące)

```ts
import { createInterceptor } from '@wembleyoz/patterns/proxy';

class PriceCalculator {
  net(items: { price: number; qty: number }[]): number {
    return items.reduce((sum, item) => sum + item.price * item.qty, 0);
  }
  gross(net: number, vatRate = 0.23): number {
    return Math.round(net * (1 + vatRate) * 100) / 100;
  }
}

const startedAt = new Map<string, number>();

const calculator = createInterceptor(new PriceCalculator(), {
  before: (method) => startedAt.set(String(method), performance.now()),
  after: (method, result) => {
    const ms = performance.now() - startedAt.get(String(method))!;
    console.log(`${String(method)} → ${String(result)} (${ms.toFixed(2)} ms)`);
  },
  error: (method, error) => console.error(`${String(method)} rzucił błąd`, error),
});

calculator.gross(calculator.net([{ price: 100, qty: 3 }])); // net → 300, gross → 369
```

W metodach asynchronicznych `after` dostaje obietnicę, a nie jej wynik. Hook
uruchamia się w chwili zwrócenia obietnicy, przed jej rozwiązaniem.

## Przypadki użycia

- **Leniwe ładowanie:** ciężkie biblioteki, połączenia i moduły tworzone dopiero
  wtedy, gdy są potrzebne.
- **Cache:** zapytania do zewnętrznych API, kosztowne obliczenia.
- **Kontrola dostępu:** uprawnienia według roli, tryb tylko do odczytu.
- **Obserwowalność:** logowanie, metryki i tracing bez zmian w klasach.
- **Proxy zdalne:** lokalny obiekt, który przekazuje wywołania przez sieć (RPC, gRPC).
- **Frameworki:** reaktywność Vue 3 i MobX, leniwe relacje w ORM-ach.

## Kiedy nie stosować

Gdy wystarczy zwykła funkcja albo prosty dekorator. `Proxy` w JavaScripcie ma
niewielki narzut wydajności i bywa nieoczywisty w debugowaniu. Nie warto go używać
w najgorętszych pętlach.

## Powiązane wzorce

- [Decorator](decorator.md) ma podobną budowę. Proxy *kontroluje dostęp* i często
  samo zarządza obiektem, a dekorator *dodaje zachowanie* składane przez klienta.
- [Adapter](adapter.md) zmienia interfejs. Proxy go zachowuje.
- [Facade](facade.md) upraszcza interfejs podsystemu. Proxy zastępuje jeden obiekt.
- [Flyweight](flyweight.md) współdzieli obiekty. Proxy buforujące zapamiętuje wyniki.

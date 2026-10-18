# Decorator (Dekorator)

> Dodaje obiektom albo funkcjom nowe zachowanie przez opakowanie ich w obiekty o tym
> samym interfejsie. Opakowania można dowolnie łączyć.

**Import:** `@wembleyoz/patterns/decorator` · **Kategoria:** strukturalne

## Po ludzku

Zamawiasz kawę i prosisz kolejno: z mlekiem, z syropem karmelowym, z bitą śmietaną. Każdy dodatek „owija” kawę i dorzuca coś od siebie (smak i cenę), a to wciąż jest kawa, którą pijesz tak samo. Możesz zamówić dowolną kombinację, a kawiarnia nie potrzebuje w menu osobnej pozycji dla każdej z nich. Dekorator działa jak takie dodatki. Nakłada na funkcję kolejne warstwy, np. zapamiętywanie wyników albo ponawianie prób, bez zmieniania tego, co w środku.

## Problem

Źródło danych zapisuje do pliku. Potem dochodzi kompresja, szyfrowanie i logowanie,
w różnych kombinacjach. Dziedziczenie daje klasy `CompressedFile`,
`EncryptedFile`, `CompressedEncryptedFile`, `LoggedCompressedEncryptedFile`… Liczba
kombinacji rośnie wykładniczo.

## Rozwiązanie

Każde zachowanie to osobne, małe opakowanie z tym samym interfejsem co oryginał.
Opakowanie robi swoje i deleguje dalej. Opakowania składamy jak warstwy cebuli,
w dowolnej kolejności i liczbie, w trakcie działania programu.

## API

| Element | Opis |
|---|---|
| `decorateObject(obj, overrides)` | Dekorator obiektu. Nadpisuje wybrane metody, a resztę deleguje. Dekoratory można zagnieżdżać. |
| `decorate(fn, ...decorators)` | Dekorator funkcji. Pierwszy na liście to warstwa zewnętrzna: `decorate(f, a, b)` ≡ `a(b(f))`. |
| `withBefore(hook)` / `withAfter(hook)` | Kod przed wywołaniem lub po nim (logowanie, metryki). |
| `withMemo(keyOf?)` | Zapamiętywanie wyników. Odrzucone obietnice są usuwane z cache. |
| `withRetry(options)` | Ponawianie funkcji asynchronicznych: `retries`, `delay`, `shouldRetry`. |

## Przykład: źródło danych z kompresją i audytem

```ts
import { deflateSync, inflateSync } from 'node:zlib';
import { decorateObject } from '@wembleyoz/patterns/decorator';

interface DataSource {
  readonly name: string;
  writeData(data: string): void;
  readData(): string;
}

class FileDataSource implements DataSource {
  #content = '';
  constructor(readonly name: string) {}
  writeData(data: string) {
    this.#content = data;
  }
  readData() {
    return this.#content;
  }
}

// Dekorator 1: kompresja (deflate + Base64)
const compression = (inner: DataSource): Partial<DataSource> => ({
  writeData: (data) => inner.writeData(deflateSync(data).toString('base64')),
  readData: () => inflateSync(Buffer.from(inner.readData(), 'base64')).toString(),
});

// Dekorator 2: audyt zapisów, z parametrem
const withAudit =
  (log: string[]) =>
  (inner: DataSource): Partial<DataSource> => ({
    writeData: (data) => {
      log.push(`zapis ${data.length} znaków do ${inner.name}`);
      inner.writeData(data);
    },
  });

const file = new FileDataSource('raport.txt');
const auditLog: string[] = [];
const source = decorateObject(decorateObject(file, compression), withAudit(auditLog));

source.writeData('A'.repeat(1000));
console.log(source.readData().length); // 1000: dane wracają w oryginalnej postaci
console.log(file.readData().length); // ~20: w pliku jest wersja skompresowana
console.log(auditLog); // ['zapis 1000 znaków do raport.txt']
console.log(source.name); // 'raport.txt', bo pola bez dekoratora są delegowane
```

## Przykład: klient API z cache, logowaniem i ponawianiem

Dekoratory funkcji dokładają zachowanie bez zmiany kodu samej funkcji. Tu pobieramy
kurs waluty z API NBP.

```ts
import { decorate, withBefore, withMemo, withRetry } from '@wembleyoz/patterns/decorator';

async function fetchExchangeRate(currency: string): Promise<number> {
  const response = await fetch(`https://api.nbp.pl/api/exchangerates/rates/a/${currency}/?format=json`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as { rates: { mid: number }[] };
  return data.rates[0]!.mid;
}

const getRate = decorate(
  fetchExchangeRate,
  withMemo(), // 1. warstwa zewnętrzna: cache
  withBefore((currency) => console.log(`Pobieram kurs ${currency}`)), // 2. logowanie
  withRetry({ retries: 3, delay: (attempt) => 200 * 2 ** attempt }), // 3. ponawianie z wykładniczym opóźnieniem
);

await getRate('eur'); // żądanie HTTP, w razie błędu do 3 ponowień
await getRate('eur'); // wynik z cache, bez żądania i bez logu
```

Kolejność ma znaczenie: cache jest na zewnątrz, więc trafienie w cache pomija
logowanie i sieć. Gdyby `withRetry` było na zewnątrz, ponawiane byłyby także
wywołania obsłużone z cache.

## Przypadki użycia

- **Przekrojowe aspekty (cross-cutting concerns):** logowanie, metryki, tracing
  (OpenTelemetry).
- **Odporność:** ponawianie z backoffem, timeouty, circuit breaker.
- **Wydajność:** cache, memoizacja, deduplikacja żądań.
- **Bezpieczeństwo:** sprawdzanie uprawnień przed wywołaniem metody.
- **Strumienie danych:** kompresja, szyfrowanie, buforowanie warstwa po warstwie.
- **Frontend:** komponenty wyższego rzędu (HOC) w React.

## Kiedy nie stosować

Gdy zachowanie jest zawsze potrzebne i nie będzie wyłączane ani łączone z innymi.
Wtedy lepiej wpisać je wprost do klasy. Głęboki stos dekoratorów utrudnia też
debugowanie, bo w stack trace widać wiele warstw opakowań.

## Powiązane wzorce

- [Proxy](proxy.md) ma podobną budowę, ale *kontroluje dostęp* do obiektu (leniwe
  tworzenie, uprawnienia) i zwykle sam zarządza jego cyklem życia. Dekorator
  *dodaje zachowanie*, a o złożeniu decyduje klient.
- [Adapter](adapter.md) zmienia interfejs. Dekorator go zachowuje.
- [Chain of Responsibility](../behavioral/chain-of-responsibility.md) też buduje
  łańcuch opakowań, ale każde ogniwo może przerwać przetwarzanie.
- [Strategy](../behavioral/strategy.md) zmienia „wnętrze” obiektu. Dekorator
  zmienia jego „skórę”.

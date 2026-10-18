# Singleton

> Gwarantuje, że obiekt istnieje w jednej instancji, i daje do niej globalny punkt
> dostępu. Instancja powstaje leniwie, przy pierwszym użyciu.

**Import:** `@wembleyoz/patterns/singleton` · **Kategoria:** kreacyjne

## Po ludzku

W biurze stoi jedna wspólna drukarka sieciowa. Nikt nie kupuje sobie osobnej, gdy chce coś wydrukować, tylko wszyscy wysyłają wydruki do tej samej. Włącza ją pierwsza osoba, która jej potrzebuje. Singleton pilnuje, żeby pewna rzecz w programie, np. połączenie z bazą danych albo ustawienia aplikacji, istniała dokładnie raz i żeby wszyscy korzystali z tej samej. Powstaje dopiero wtedy, gdy ktoś pierwszy raz jej potrzebuje.

## Problem

Niektóre zasoby powinny istnieć tylko raz: pula połączeń z bazą, wczytana
konfiguracja, klient SDK z kosztowną inicjalizacją. Zwykła zmienna globalna może
zostać nadpisana, a tworzenie zasobu przy imporcie modułu spowalnia start aplikacji.
Klasyczne `static getInstance()` trudno z kolei zresetować w testach.

## Rozwiązanie

`singleton(factory)` zwraca funkcję dostępu. Pierwsze wywołanie tworzy instancję,
kolejne zwracają tę samą. Wariant `asyncSingleton` obsługuje asynchroniczną
inicjalizację: równoległe wywołania czekają na jedną obietnicę, a nieudana
inicjalizacja nie zostaje zapamiętana. Oba warianty mają `reset()` do testów.

## API

| Element | Opis |
|---|---|
| `singleton(factory)` | Zwraca `get()`. Pierwsze wywołanie tworzy instancję, następne zwracają tę samą. |
| `asyncSingleton(factory)` | To samo dla `async`. Współdzieli trwającą inicjalizację i ponawia ją po błędzie. |
| `get.initialized` | Czy instancja już istnieje. |
| `get.reset()` | Usuwa instancję. Następne wywołanie utworzy nową (przydatne w testach). |

## Przykład: konfiguracja aplikacji

```ts
import { singleton } from '@wembleyoz/patterns/singleton';

interface AppConfig {
  port: number;
  databaseUrl: string;
  debug: boolean;
}

export const getConfig = singleton((): AppConfig => {
  console.log('Wczytuję konfigurację…'); // wykona się tylko raz
  return {
    port: Number(process.env.PORT ?? 3000),
    databaseUrl: process.env.DATABASE_URL ?? 'postgres://localhost/app',
    debug: process.env.DEBUG === '1',
  };
});

console.log(getConfig.initialized); // false: nic jeszcze nie wczytano
console.log(getConfig().port); // tu następuje wczytanie
console.log(getConfig() === getConfig()); // true
```

## Przykład: pula połączeń z bazą danych

Na starcie serwera kilka żądań może jednocześnie poprosić o połączenie.
`asyncSingleton` sprawia, że powstanie dokładnie jedna pula.

```ts
import { asyncSingleton } from '@wembleyoz/patterns/singleton';

interface Pool {
  query(sql: string): Promise<unknown[]>;
  end(): Promise<void>;
}
declare function createPool(url: string): Promise<Pool>;

export const getDb = asyncSingleton(() => createPool(process.env.DATABASE_URL ?? 'postgres://localhost/app'));

// Dwa równoległe żądania: powstaje tylko jedna pula połączeń.
const [a, b] = await Promise.all([getDb(), getDb()]);
console.log(a === b); // true

// Jeśli baza była niedostępna, następne wywołanie spróbuje ponownie,
// zamiast w nieskończoność zwracać ten sam błąd.

// W testach: zamknij pulę i zacznij od czystego stanu.
await (await getDb()).end();
getDb.reset();
```

## Przypadki użycia

- **Konfiguracja:** zmienne środowiskowe i pliki konfiguracyjne wczytane raz.
- **Połączenia:** pula PostgreSQL, klient Redis, połączenie z kolejką
  (RabbitMQ, Kafka).
- **Klienci SDK:** S3, Stripe, Firebase, czyli obiekty kosztowne w tworzeniu i
  bezpieczne do współdzielenia.
- **Logger i metryki:** jedna instancja z jedną konfiguracją formatowania i wyjścia.
- **Pamięć podręczna procesu:** wspólny cache w pamięci dla całej aplikacji.

## Kiedy nie stosować

Gdy singleton ukrywałby zależności: funkcja, która w środku woła `getDb()`, jest
trudniejsza do testowania niż funkcja, która dostaje `db` jako parametr. Singleton
sprawdza się na *krawędziach* aplikacji (bootstrap, kompozycja zależności). W logice
biznesowej lepiej przekazywać zależności jawnie (dependency injection). W testach
zawsze wołaj `reset()`, żeby stan nie przeciekał między testami.

## Powiązane wzorce

- [Facade](../structural/facade.md): fasada nad podsystemem często jest
  singletonem.
- Fabryki z [Abstract Factory](abstract-factory.md) i [Builder](builder.md) często
  wystarczą w jednej instancji.
- [Flyweight](../structural/flyweight.md) przypomina singleton, ale współdzieli
  *wiele* obiektów, po jednym na każdy unikalny stan.

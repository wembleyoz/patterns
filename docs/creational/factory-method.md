# Factory Method (Metoda wytwórcza)

> Tworzenie obiektu przenosimy do osobnej metody lub fabryki. Kod, który z obiektów
> korzysta, zna tylko ich wspólny interfejs, a nie konkretne klasy.

**Import:** `@wembleyoz/patterns/factory-method` · **Kategoria:** kreacyjne

## Po ludzku

Wyobraź sobie firmę kurierską. Klient mówi tylko: „dostarczcie tę paczkę”. Nie wybiera, czy pojedzie ciężarówka, statek czy samolot, bo to decyzja oddziału, który zna trasę. Metoda wytwórcza działa tak samo. Program prosi o „coś, co dostarczy paczkę”, a o tym, *co dokładnie* zostanie użyte, decyduje jedno, wyznaczone miejsce. Gdy firma kupi drony, wystarczy zmienić decyzję w tym jednym miejscu, a nie uczyć wszystkich klientów nowego słowa.

## Problem

Aplikacja logistyczna na początku obsługuje tylko ciężarówki, więc `new Truck()`
jest rozsiane po całym kodzie. Kiedy firma dodaje transport morski, trzeba zmienić
każde z tych miejsc i dopisać kolejne `if`-y. Logika biznesowa jest na sztywno
związana z konkretnymi klasami.

## Rozwiązanie

Konstruktor wywołujemy w jednym miejscu: w metodzie wytwórczej. Podklasa albo
rejestr decyduje, *jaki* obiekt powstaje. Reszta kodu pracuje na interfejsie
`Transport` i nie musi tego wiedzieć.

## API

| Element | Opis |
|---|---|
| `Creator<T, A>` | Klasa bazowa. Podklasa implementuje `protected factoryMethod(...args)`, klienci wołają `create(...args)`. |
| `FactoryRegistry<K, T, A>` | Rejestr fabryk wybieranych po kluczu w czasie działania: `register`, `create`, `has`, `keys`, `unregister`. |
| `Factory<T, A>` | Typ funkcji tworzącej: `(...args: A) => T`. |

## Przykład: klasyczna metoda wytwórcza

```ts
import { Creator } from '@wembleyoz/patterns/factory-method';

interface Transport {
  deliver(cargo: string): string;
}

class Truck implements Transport {
  deliver(cargo: string) {
    return `${cargo}: transport drogowy`;
  }
}

class Ship implements Transport {
  deliver(cargo: string) {
    return `${cargo}: transport morski`;
  }
}

// Logika biznesowa jest wspólna. Podklasy decydują tylko o środku transportu.
abstract class Logistics extends Creator<Transport> {
  planDelivery(cargo: string): string {
    const transport = this.create();
    return transport.deliver(cargo);
  }
}

class RoadLogistics extends Logistics {
  protected factoryMethod() {
    return new Truck();
  }
}

class SeaLogistics extends Logistics {
  protected factoryMethod() {
    return new Ship();
  }
}

console.log(new RoadLogistics().planDelivery('jabłka')); // 'jabłka: transport drogowy'
console.log(new SeaLogistics().planDelivery('samochody')); // 'samochody: transport morski'
```

## Przykład: wybór implementacji na podstawie danych

Kanał powiadomień zależy od preferencji użytkownika. Dodanie nowego kanału to jedno
wywołanie `register`, a kod wysyłający wiadomości się nie zmienia.

```ts
import { FactoryRegistry } from '@wembleyoz/patterns/factory-method';

interface Notifier {
  send(to: string, message: string): Promise<void>;
}

type Channel = 'email' | 'sms' | 'push';

// Trzeci parametr typu to argumenty fabryki, tutaj klucz API.
const notifiers = new FactoryRegistry<Channel, Notifier, [apiKey: string]>()
  .register('email', (apiKey) => ({
    async send(to, message) {
      console.log(`[e-mail, klucz ${apiKey}] ${to}: ${message}`);
    },
  }))
  .register('sms', (apiKey) => ({
    async send(to, message) {
      console.log(`[SMS, klucz ${apiKey}] ${to}: ${message}`);
    },
  }));

const user = { contact: '+48 600 000 000', preferredChannel: 'sms' as Channel };

const channel = notifiers.has(user.preferredChannel) ? user.preferredChannel : 'email';
await notifiers.create(channel, 'sekretny-klucz').send(user.contact, 'Twoja paczka jest w drodze');

// Próba podwójnej rejestracji to błąd, chyba że jawnie podasz { override: true }.
notifiers.register('push', (apiKey) => ({ async send() {} }));
```

## Przypadki użycia

- **Integracje z dostawcami:** bramki płatności (`stripe`, `payu`, `przelewy24`)
  wybierane na podstawie kraju klienta albo konfiguracji sklepu.
- **Parsery i eksportery:** `csv`, `json`, `xlsx` za wspólnym interfejsem `Parser`,
  wybierane po rozszerzeniu pliku.
- **Systemy wtyczek:** wtyczka rejestruje własną fabrykę pod nazwą, a aplikacja
  tworzy obiekty, nie znając kodu wtyczki.
- **Testy:** podklasa `Creator` w testach zwraca atrapę (mock) zamiast prawdziwego
  klienta HTTP, a logika biznesowa zostaje bez zmian.
- **Frameworki:** framework definiuje szkielet i woła metodę wytwórczą, a użytkownik
  nadpisuje ją, żeby podstawić własny komponent.

## Kiedy nie stosować

Gdy istnieje tylko jedna implementacja i nic nie wskazuje, że pojawi się druga.
Wtedy zwykłe `new Truck()` jest prostsze i czytelniejsze.

## Powiązane wzorce

- [Abstract Factory](abstract-factory.md) tworzy całe rodziny powiązanych obiektów.
  Często składa się z kilku metod wytwórczych.
- [Prototype](prototype.md) tworzy obiekty przez kopiowanie zamiast dziedziczenia.
- W [Template Method](../behavioral/template-method.md) metoda wytwórcza bywa jednym
  z kroków szablonu.

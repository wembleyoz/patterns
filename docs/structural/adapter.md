# Adapter

> Pozwala współpracować obiektom o niezgodnych interfejsach. Jeden z nich opakowujemy
> w „tłumacza”, który wystawia interfejs oczekiwany przez klienta.

**Import:** `@wembleyoz/patterns/adapter` · **Kategoria:** strukturalne

## Po ludzku

Jedziesz do Wielkiej Brytanii i okazuje się, że twoja ładowarka nie pasuje do tamtejszych gniazdek. Nie wymieniasz ładowarki ani gniazdek w hotelu, tylko kupujesz przejściówkę. Adapter w programie to taka przejściówka. Pozwala połączyć dwie części, które „mówią różnymi językami”, np. aplikację sklepu z zewnętrzną usługą płatności, bez przerabiania żadnej z nich.

## Problem

Aplikacja ma własny interfejs `PaymentGateway`, a nowy dostawca płatności daje SDK o
zupełnie innym API: kwoty w groszach, inne nazwy pól, inne statusy. Nie możemy
zmienić SDK, a nie chcemy, żeby jego szczegóły rozlały się po całym kodzie.

## Rozwiązanie

Tworzymy adapter, czyli obiekt, który implementuje *nasz* interfejs, a w środku woła
obce API i tłumaczy dane w obie strony. Reszta aplikacji nie wie o istnieniu SDK.
Zmiana dostawcy oznacza napisanie nowego adaptera, bez zmian w logice biznesowej.

## API

| Element | Opis |
|---|---|
| `Adapter<Adaptee>` | Klasa bazowa adaptera klasowego. Obiekt adaptowany jest dostępny jako `this.adaptee`. |
| `adaptObject(adaptee, mapping)` | Adapter bez klasy. Każde pole celu jest wyliczane z obiektu adaptowanego na bieżąco (getter). |
| `adaptFunction(fn, { args, result })` | Adaptuje funkcję: tłumaczy argumenty wejściowe i wynik. |
| `AdapterMapping<Adaptee, Target>` | Typ mapowania dla `adaptObject`. |

## Przykład: zewnętrzna bramka płatności

```ts
import { Adapter } from '@wembleyoz/patterns/adapter';

// Interfejs, którego oczekuje nasza aplikacja.
interface PaymentGateway {
  charge(amount: number, customerId: string): Promise<{ success: boolean; transactionId: string }>;
}

// Zewnętrzne SDK o zupełnie innym API: kwoty w groszach, inne nazwy pól.
class LegacyPaySdk {
  async makePayment(request: { amount_minor: number; currency: 'PLN'; client_ref: string }) {
    const status: 'OK' | 'DECLINED' = request.amount_minor > 0 ? 'OK' : 'DECLINED';
    return { status, ref: `TX-${request.client_ref}-${request.amount_minor}` };
  }
}

class LegacyPayAdapter extends Adapter<LegacyPaySdk> implements PaymentGateway {
  async charge(amount: number, customerId: string) {
    const response = await this.adaptee.makePayment({
      amount_minor: Math.round(amount * 100),
      currency: 'PLN',
      client_ref: customerId,
    });
    return { success: response.status === 'OK', transactionId: response.ref };
  }
}

// Kod sklepu zna tylko PaymentGateway.
async function checkout(gateway: PaymentGateway) {
  const result = await gateway.charge(49.99, 'klient-42');
  console.log(result); // { success: true, transactionId: 'TX-klient-42-4999' }
}

await checkout(new LegacyPayAdapter(new LegacyPaySdk()));
```

## Przykład: adapter obiektu bez klasy

`adaptObject` tworzy obiekt, którego pola są liczone na bieżąco z obiektu
adaptowanego. Adapter zawsze pokazuje aktualny stan. Metody zapisujemy jako
`(adaptee) => (...argumenty) => wynik`.

```ts
import { adaptObject } from '@wembleyoz/patterns/adapter';

interface Temperature {
  celsius: number;
  summary(): string;
}

// Czujnik z USA podaje stopnie Fahrenheita i stale aktualizuje odczyt.
const sensor = { fahrenheit: 68, location: 'Chicago' };
const toCelsius = (f: number) => Math.round(((f - 32) * 5) / 9);

const temperature = adaptObject<typeof sensor, Temperature>(sensor, {
  celsius: (s) => toCelsius(s.fahrenheit),
  summary: (s) => () => `${s.location}: ${toCelsius(s.fahrenheit)}°C`,
});

console.log(temperature.celsius); // 20
sensor.fahrenheit = 86;
console.log(temperature.summary()); // 'Chicago: 30°C', bo adapter czyta aktualny stan
```

## Przykład: adapter funkcji

Stara funkcja przyjmuje daty jako tekst `DD.MM.RRRR` i zwraca liczbę jako string.
Nowy kod chce pracować na `Date` i `number`.

```ts
import { adaptFunction } from '@wembleyoz/patterns/adapter';

declare function legacyWorkdays(from: string, to: string): string;

const toPolishDate = (date: Date) =>
  date.toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' });

const workdaysBetween = adaptFunction(legacyWorkdays, {
  args: (range: { from: Date; to: Date }) => [toPolishDate(range.from), toPolishDate(range.to)] as [string, string],
  result: (value) => Number.parseInt(value, 10),
});

const days: number = workdaysBetween({ from: new Date('2026-10-01'), to: new Date('2026-10-31') });
```

## Przypadki użycia

- **Zewnętrzne SDK:** płatności, mapy, wysyłka e-maili czy SMS-ów za własnym
  interfejsem. Zmiana dostawcy to nowy adapter, a nie refaktoryzacja całej aplikacji.
- **Kod legacy:** stary moduł z niewygodnym API włączony do nowej architektury.
- **Formaty danych:** XML na JSON, `snake_case` na `camelCase`, grosze na złotówki,
  stopnie Fahrenheita na Celsjusza.
- **Wielu dostawców, jeden interfejs:** kilku przewoźników (InPost, DPD, DHL) za
  interfejsem `ShippingProvider`.
- **Testy:** adapter na atrapę (fake) zewnętrznego serwisu.

## Kiedy nie stosować

Gdy możesz po prostu zmienić jedną ze stron, bo obie są twoim kodem. Wtedy lepiej
ujednolicić interfejs, niż dokładać warstwę tłumaczącą.

## Powiązane wzorce

- [Bridge](bridge.md) projektujemy *z góry*, żeby rozdzielić abstrakcję od
  implementacji. Adapter dopasowuje *istniejące* elementy po fakcie.
- [Decorator](decorator.md) zachowuje interfejs i dodaje zachowanie. Adapter zmienia
  interfejs.
- [Facade](facade.md) tworzy *nowy*, prostszy interfejs dla całego podsystemu.
  Adapter dopasowuje jeden obiekt do istniejącego interfejsu.
- [Proxy](proxy.md) ma ten sam interfejs co obiekt, który zastępuje.

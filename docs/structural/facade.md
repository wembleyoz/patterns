# Facade (Fasada)

> Daje prosty interfejs do złożonego podsystemu, czyli biblioteki, frameworka albo
> zestawu serwisów. Klient woła kilka operacji na poziomie zadania zamiast
> koordynować wiele obiektów.

**Import:** `@wembleyoz/patterns/facade` · **Kategoria:** strukturalne

## Po ludzku

Dzwonisz do sklepu i mówisz: „chcę zamówić laptopa”. Konsultant przyjmuje zamówienie, a za kulisami magazyn rezerwuje towar, księgowość pobiera płatność, kurier dostaje zlecenie, a ty dostajesz e-mail z potwierdzeniem. Rozmawiasz z jedną osobą i nie musisz nic wiedzieć o działach na zapleczu. Fasada to taki konsultant: jedno proste okienko do skomplikowanego zaplecza.

## Problem

Złożenie zamówienia wymaga rezerwacji towaru, obciążenia karty, utworzenia etykiety
przesyłki i wysłania e-maila, w odpowiedniej kolejności i z obsługą błędów. Jeśli
każdy kontroler robi to sam, logika się powiela, a kod klienta zależy od czterech
serwisów i ich szczegółów.

## Rozwiązanie

Fasada wystawia jedną metodę `placeOrder(order)`, która w środku koordynuje
podsystemy. Klient zależy tylko od fasady. Podsystemy nadal są dostępne bezpośrednio
dla tych, którzy potrzebują pełnej kontroli.

## API

| Element | Opis |
|---|---|
| `createFacade(subsystems, operations)` | Tworzy obiekt fasady. Każda operacja dostaje podsystemy jako pierwszy argument, a w publicznym API ten argument znika. |
| `Facade<Subsystems>` | Klasa bazowa fasady klasowej. Podsystemy są dostępne jako `this.subsystems`. |
| `FacadeApi<S, O>` | Typ publicznego API, czyli operacje bez parametru `subsystems`. |

## Przykład: składanie zamówienia

```ts
import { createFacade } from '@wembleyoz/patterns/facade';

// Podsystemy, każdy z własnym, szczegółowym API.
const inventory = {
  reserve: async (sku: string, qty: number) => ({ reservationId: `R-${sku}-${qty}` }),
  release: async (reservationId: string) => console.log(`Zwolniono rezerwację ${reservationId}`),
};
const payments = {
  charge: async (customerId: string, amount: number) => {
    if (amount > 10_000) throw new Error('Przekroczono limit karty');
    return { paymentId: `P-${customerId}-${amount}` };
  },
};
const shipping = {
  createLabel: async (address: string) => ({ trackingNumber: `PL${address.length}0042` }),
};
const mailer = {
  send: async (to: string, subject: string) => console.log(`E-mail do ${to}: ${subject}`),
};

type Order = { customerId: string; email: string; address: string; sku: string; qty: number; amount: number };

const shop = createFacade(
  { inventory, payments, shipping, mailer },
  {
    async placeOrder(s, order: Order) {
      const { reservationId } = await s.inventory.reserve(order.sku, order.qty);
      try {
        const { paymentId } = await s.payments.charge(order.customerId, order.amount);
        const { trackingNumber } = await s.shipping.createLabel(order.address);
        await s.mailer.send(order.email, `Zamówienie opłacone, numer przesyłki: ${trackingNumber}`);
        return { paymentId, trackingNumber };
      } catch (error) {
        await s.inventory.release(reservationId); // kompensacja: oddaj towar
        throw error;
      }
    },
  },
);

// Klient woła jedną metodę zamiast koordynować cztery serwisy.
const result = await shop.placeOrder({
  customerId: 'c-1',
  email: 'ania@example.com',
  address: 'Kraków, ul. Długa 1',
  sku: 'LAPTOP-15',
  qty: 1,
  amount: 4999,
});
console.log(result.trackingNumber);
```

## Przykład: fasada klasowa nad biblioteką

Wersja klasowa przydaje się, gdy fasada ma własny stan albo prywatne metody
pomocnicze.

```ts
import { Facade } from '@wembleyoz/patterns/facade';

// Szczegółowe API biblioteki do obróbki wideo (np. ffmpeg).
declare const probe: { codecOf(file: string): Promise<string> };
declare const decoder: { decode(file: string, codec: string): Promise<Uint8Array> };
declare const audio: { normalize(raw: Uint8Array): Uint8Array };
declare const encoder: { encode(raw: Uint8Array, format: 'mp4' | 'webm'): Promise<Uint8Array> };

type VideoLib = { probe: typeof probe; decoder: typeof decoder; audio: typeof audio; encoder: typeof encoder };

class VideoConverter extends Facade<VideoLib> {
  async convert(file: string, format: 'mp4' | 'webm'): Promise<Uint8Array> {
    const { probe, decoder, audio, encoder } = this.subsystems;
    const codec = await probe.codecOf(file);
    const raw = await decoder.decode(file, codec);
    return encoder.encode(audio.normalize(raw), format);
  }
}

const converter = new VideoConverter({ probe, decoder, audio, encoder });
const mp4 = await converter.convert('wakacje.ogg', 'mp4');
```

## Przypadki użycia

- **Opakowanie złożonych SDK:** np. wysyłka pliku do S3 (multipart, ponawianie,
  sumy kontrolne) za jedną metodą `upload(file)`.
- **Orkiestracja procesów:** zamówienie, rejestracja użytkownika, onboarding.
- **Publiczne API modułu:** w modularnym monolicie inne moduły widzą tylko fasadę,
  a nie wewnętrzne klasy.
- **Granica z systemem legacy:** nowy kod rozmawia z fasadą, a za nią kryje się
  stary system.
- **Narzędzia CLI:** jedna komenda uruchamia wiele kroków (build, testy, wdrożenie).

## Kiedy nie stosować

Gdy fasada zaczyna robić wszystko i staje się „boskim obiektem” zależnym od połowy
aplikacji. Wtedy podziel ją na kilka mniejszych fasad według obszarów.

## Powiązane wzorce

- [Adapter](adapter.md) dopasowuje *jeden* obiekt do istniejącego interfejsu.
  Fasada tworzy *nowy*, prostszy interfejs do całego podsystemu.
- [Mediator](../behavioral/mediator.md) też centralizuje komunikację, ale
  komponenty go znają i z nim rozmawiają. Podsystemy za fasadą nie wiedzą o jej
  istnieniu.
- [Singleton](../creational/singleton.md): fasada zwykle wystarcza w jednej
  instancji.

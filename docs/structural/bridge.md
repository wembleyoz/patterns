# Bridge (Most)

> Dzieli dużą klasę albo zestaw blisko powiązanych klas na dwie niezależne hierarchie:
> **abstrakcję** i **implementację**. Łączy je kompozycja, więc każda strona może
> rozwijać się osobno.

**Import:** `@wembleyoz/patterns/bridge` · **Kategoria:** strukturalne

## Po ludzku

Pilot i telewizor to dwie osobne rzeczy. Możesz kupić nowy pilot do starego telewizora albo użyć starego pilota z nowym telewizorem, bo łączy je prosty, wspólny zestaw przycisków. Gdyby każdy pilot był na stałe zrośnięty z jednym modelem telewizora, każda nowa kombinacja oznaczałaby nowe urządzenie. Most rozdziela takie rzeczy na dwie niezależne części, które można dowolnie łączyć.

## Problem

Mamy piloty (zwykły i zaawansowany) oraz urządzenia (telewizor, radio). Jeśli
modelujemy to dziedziczeniem, powstają klasy `BasicTvRemote`, `BasicRadioRemote`,
`AdvancedTvRemote`, `AdvancedRadioRemote`… Każdy nowy pilot albo urządzenie mnoży
liczbę klas: 3 piloty × 5 urządzeń to 15 klas.

## Rozwiązanie

Pilot (abstrakcja) *zawiera* urządzenie (implementację) zamiast po nim dziedziczyć.
Piloty rozwijamy w jednej hierarchii, urządzenia w drugiej, a łączymy je w dowolnej
kombinacji. 3 piloty i 5 urządzeń to wtedy 8 klas zamiast 15. Implementację można
nawet wymienić w trakcie działania programu.

## API

| Element | Opis |
|---|---|
| `Abstraction<Impl>` | Klasa bazowa abstrakcji. Implementacja jest dostępna jako `this.implementation`. |
| `setImplementation(impl)` | Wymienia implementację w trakcie działania. |
| `getImplementation()` | Zwraca bieżącą implementację. |

## Przykład: piloty i urządzenia

```ts
import { Abstraction } from '@wembleyoz/patterns/bridge';

// Strona implementacji: urządzenia
interface Device {
  readonly name: string;
  isEnabled(): boolean;
  enable(): void;
  disable(): void;
  getVolume(): number;
  setVolume(percent: number): void;
}

class BasicDevice implements Device {
  #enabled = false;
  #volume = 30;

  constructor(readonly name: string) {}

  isEnabled() {
    return this.#enabled;
  }
  enable() {
    this.#enabled = true;
  }
  disable() {
    this.#enabled = false;
  }
  getVolume() {
    return this.#volume;
  }
  setVolume(percent: number) {
    this.#volume = Math.max(0, Math.min(100, percent));
  }
}

// Strona abstrakcji: piloty
class RemoteControl extends Abstraction<Device> {
  togglePower(): void {
    if (this.implementation.isEnabled()) this.implementation.disable();
    else this.implementation.enable();
  }

  volumeUp(): void {
    this.implementation.setVolume(this.implementation.getVolume() + 10);
  }

  volumeDown(): void {
    this.implementation.setVolume(this.implementation.getVolume() - 10);
  }
}

class AdvancedRemoteControl extends RemoteControl {
  mute(): void {
    this.implementation.setVolume(0);
  }
}

const tv = new BasicDevice('Telewizor');
const radio = new BasicDevice('Radio');

const remote = new AdvancedRemoteControl(tv);
remote.togglePower();
remote.volumeUp();
console.log(tv.getVolume()); // 40

remote.setImplementation(radio); // ten sam pilot, inne urządzenie
remote.mute();
console.log(radio.getVolume()); // 0
```

## Przykład: typy powiadomień × kanały wysyłki

Rodzaje powiadomień (alert o awarii, raport tygodniowy) rozwijają się niezależnie od
kanałów (Slack, e-mail, SMS). Każdy rodzaj działa z każdym kanałem.

```ts
import { Abstraction } from '@wembleyoz/patterns/bridge';

interface MessageSender {
  send(title: string, body: string): Promise<void>;
}

const slack: MessageSender = {
  async send(title, body) {
    console.log(`[Slack] *${title}*\n${body}`);
  },
};

const email: MessageSender = {
  async send(title, body) {
    console.log(`[E-mail] Temat: ${title}\n\n${body}`);
  },
};

abstract class Notification extends Abstraction<MessageSender> {
  abstract notify(): Promise<void>;
}

class OutageAlert extends Notification {
  constructor(
    sender: MessageSender,
    private readonly service: string,
  ) {
    super(sender);
  }

  notify() {
    return this.implementation.send(`Awaria: ${this.service}`, 'Dyżurny zespół został powiadomiony.');
  }
}

class WeeklyReport extends Notification {
  constructor(
    sender: MessageSender,
    private readonly stats: { orders: number; revenue: number },
  ) {
    super(sender);
  }

  notify() {
    const revenue = this.stats.revenue.toLocaleString('pl-PL');
    return this.implementation.send('Raport tygodniowy', `Zamówienia: ${this.stats.orders}\nPrzychód: ${revenue} zł`);
  }
}

await new OutageAlert(slack, 'płatności').notify();
await new WeeklyReport(email, { orders: 1284, revenue: 98_450 }).notify();
```

## Przypadki użycia

- **Wieloplatformowość:** logika aplikacji (abstrakcja) i API systemu operacyjnego
  albo przeglądarki (implementacja).
- **Renderowanie:** komponenty graficzne niezależne od silnika (Canvas, SVG, WebGL).
- **Powiadomienia:** rodzaj wiadomości × kanał wysyłki.
- **Dostęp do danych:** repozytoria niezależne od sterownika bazy danych.
- **Sterowniki urządzeń:** wspólna logika sterowania × konkretne modele sprzętu.

## Kiedy nie stosować

Gdy jest tylko jeden wymiar zmienności. Jeśli wszystkie piloty działają z jednym
typem urządzenia, most dokłada niepotrzebną warstwę pośrednią.

## Powiązane wzorce

- [Adapter](adapter.md) naprawia niezgodność *po fakcie*. Bridge projektujemy *z
  góry*.
- [Strategy](../behavioral/strategy.md) ma podobną budowę (kompozycja zamiast
  dziedziczenia), ale służy do wymiany algorytmu. Bridge rozdziela całe hierarchie.
- [Abstract Factory](../creational/abstract-factory.md) może tworzyć pasujące pary
  abstrakcja–implementacja.

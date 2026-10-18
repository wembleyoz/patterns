# Mediator

> Komponenty nie komunikują się bezpośrednio, tylko zgłaszają zdarzenia do
> mediatora, który decyduje, kto i jak ma zareagować.

**Import:** `@wembleyoz/patterns/mediator` · **Kategoria:** behawioralne

## Po ludzku

Piloci samolotów nie ustalają między sobą, kto pierwszy ląduje. Każdy rozmawia tylko z wieżą kontroli lotów, która zna całą sytuację i wydaje polecenia. Bez wieży każdy pilot musiałby rozmawiać z każdym, a przy dużym ruchu skończyłoby się to chaosem. Mediator w programie to taka wieża. Elementy, np. pola formularza, zgłaszają mu, co się stało, a on decyduje, jak mają zareagować pozostałe.

## Problem

W oknie logowania i rejestracji przełącznik trybu pokazuje albo ukrywa pole „Powtórz
hasło”, wpisywanie tekstu włącza albo wyłącza przycisk, a przycisk wysyła formularz.
Jeśli komponenty wołają się nawzajem, każdy zna wszystkie pozostałe. Nie da się
użyć pola tekstowego w innym formularzu, a każda zmiana reguł oznacza edycję wielu
klas.

## Rozwiązanie

Komponenty znają tylko mediatora i zgłaszają mu, co się stało: „zmieniono tekst”,
„kliknięto”. Reguły współpracy („gdy zmienia się tryb, pokaż pole i zwaliduj
formularz”) są w jednym miejscu. Komponenty stają się niezależne i można ich użyć
gdzie indziej.

## API

| Element | Opis |
|---|---|
| `Mediator<Events>` | `on(event, (payload, sender) => …)` rejestruje reakcję, `notify(sender, event, payload)` zgłasza zdarzenie. Typy zdarzeń i ich danych sprawdza kompilator. |
| `Colleague<Events>` | Klasa bazowa komponentu: `setMediator(m)` i chronione `this.notify(event, payload)`. Mediatora można też podać w konstruktorze. |
| `MediatorHandler<Payload>` | Typ funkcji reagującej. |

Zdarzenia typu `void` wywołuje się bez danych: `notify('submitClicked')`.

## Przykład: okno logowania i rejestracji

```ts
import { Colleague, Mediator } from '@wembleyoz/patterns/mediator';

type AuthEvents = {
  modeChanged: 'login' | 'register';
  textChanged: { field: string; value: string };
  submitClicked: void;
};

class TextField extends Colleague<AuthEvents> {
  value = '';
  visible = true;

  constructor(readonly name: string) {
    super();
  }

  type(value: string): void {
    this.value = value;
    this.notify('textChanged', { field: this.name, value });
  }
}

class ModeToggle extends Colleague<AuthEvents> {
  mode: 'login' | 'register' = 'login';

  toggle(): void {
    this.mode = this.mode === 'login' ? 'register' : 'login';
    this.notify('modeChanged', this.mode);
  }
}

class SubmitButton extends Colleague<AuthEvents> {
  enabled = false;

  click(): void {
    if (this.enabled) this.notify('submitClicked');
  }
}

// Mediator to jedyne miejsce, które zna wszystkie komponenty i reguły ich współpracy.
function createAuthDialog() {
  const dialog = new Mediator<AuthEvents>();
  const email = new TextField('email');
  const password = new TextField('password');
  const repeatPassword = new TextField('repeatPassword');
  const mode = new ModeToggle();
  const submit = new SubmitButton();
  for (const component of [email, password, repeatPassword, mode, submit]) component.setMediator(dialog);
  repeatPassword.visible = false;

  const validate = () => {
    const basicsOk = email.value.includes('@') && password.value.length >= 8;
    submit.enabled = mode.mode === 'login' ? basicsOk : basicsOk && repeatPassword.value === password.value;
  };

  dialog.on('modeChanged', (newMode) => {
    repeatPassword.visible = newMode === 'register';
    validate();
  });
  dialog.on('textChanged', validate);
  dialog.on('submitClicked', () => {
    console.log(`${mode.mode === 'login' ? 'Logowanie' : 'Rejestracja'}: ${email.value}`);
  });

  return { email, password, repeatPassword, mode, submit };
}

const ui = createAuthDialog();
ui.email.type('ola@example.com');
ui.password.type('tajnehaslo');
ui.submit.click(); // 'Logowanie: ola@example.com'

ui.mode.toggle(); // pojawia się pole „Powtórz hasło”, a przycisk się wyłącza
ui.submit.click(); // nic się nie dzieje, bo formularz jest niepoprawny
ui.repeatPassword.type('tajnehaslo');
ui.submit.click(); // 'Rejestracja: ola@example.com'
```

## Przykład: pokój czatu

Uczestnicy nie trzymają referencji do siebie nawzajem. Pokój (mediator) decyduje,
kto dostaje wiadomość: wszyscy albo tylko adresat wiadomości prywatnej.

```ts
import { Colleague, Mediator } from '@wembleyoz/patterns/mediator';

type ChatEvents = { message: { text: string; to?: string } };

class ChatUser extends Colleague<ChatEvents> {
  readonly inbox: string[] = [];

  constructor(
    readonly name: string,
    room: Mediator<ChatEvents>,
  ) {
    super(room);
  }

  say(text: string, to?: string): void {
    this.notify('message', { text, to });
  }
}

const room = new Mediator<ChatEvents>();
const members: ChatUser[] = [];

room.on('message', ({ text, to }, sender) => {
  const author = sender as ChatUser;
  for (const member of members) {
    if (member === author) continue;
    if (to && member.name !== to) continue;
    member.inbox.push(`${author.name}${to ? ' (prywatnie)' : ''}: ${text}`);
  }
});

const ania = new ChatUser('Ania', room);
const bartek = new ChatUser('Bartek', room);
const celina = new ChatUser('Celina', room);
members.push(ania, bartek, celina);

ania.say('Cześć wszystkim!');
bartek.say('Masz chwilę?', 'Celina');

console.log(celina.inbox); // ['Ania: Cześć wszystkim!', 'Bartek (prywatnie): Masz chwilę?']
console.log(ania.inbox); // []
```

## Przypadki użycia

- **Złożone formularze i okna dialogowe:** pola zależne od siebie, walidacja,
  włączanie i wyłączanie przycisków.
- **Czat i współpraca w czasie rzeczywistym:** pokój jako mediator między
  uczestnikami.
- **Kontrola ruchu:** wieża kontroli lotów, sterowanie windami, robotami w magazynie.
- **Mikrofrontendy i moduły:** komunikacja przez wspólną szynę zamiast importów
  między modułami.
- **Gry:** koordynacja zdarzeń między systemami (fizyka, dźwięk, UI).

## Kiedy nie stosować

Gdy komponentów jest dwa albo trzy i ich relacja jest prosta. Mediator łatwo
przeradza się w „boski obiekt”, który wie wszystko o wszystkich. Jeśli rośnie,
podziel go według obszarów.

## Powiązane wzorce

- [Observer](observer.md): obserwatorzy subskrybują zdarzenia *konkretnego*
  obiektu. Mediator to *centralny* punkt, przez który komponenty rozmawiają ze sobą.
  Wewnętrznie mediator często jest zbudowany na mechanizmie obserwatora.
- [Facade](../structural/facade.md) upraszcza dostęp do podsystemu, który o fasadzie
  nie wie. Komponenty wiedzą o mediatorze.
- [Chain of Responsibility](chain-of-responsibility.md), [Command](command.md) i
  Observer to inne sposoby łączenia nadawców z odbiorcami.

# State (Stan)

> Obiekt zmienia zachowanie, gdy zmienia się jego stan wewnętrzny. Wygląda to tak,
> jakby zmienił klasę.

**Import:** `@wembleyoz/patterns/state` · **Kategoria:** behawioralne

## Po ludzku

Ten sam przycisk w odtwarzaczu muzyki działa różnie w zależności od sytuacji. Gdy muzyka gra, pauzuje. Gdy jest pauza, wznawia. Gdy ekran jest zablokowany, nie robi nic. Podobnie z zamówieniem: opłacone można wysłać, nieopłaconego nie. Wzorzec Stan porządkuje takie zachowania. Każda sytuacja (stan) ma własne zasady i sama wie, do jakiego stanu można przejść dalej, więc program nie musi na każdym kroku sprawdzać, w jakim stanie się znajduje.

## Problem

Zamówienie może być nowe, opłacone, wysłane albo anulowane. Każda metoda (`pay`,
`ship`, `cancel`) zaczyna się od `switch (this.status)` z przypadkiem dla każdego
stanu. Nowy stan oznacza edycję wszystkich metod, a łatwo zapomnieć o którymś
przejściu, np. pozwolić wysłać zamówienie nieopłacone.

## Rozwiązanie

`@wembleyoz/patterns` daje dwa warianty:

1. **Klasyczny (`State` + `StateContext`):** każdy stan to osobna klasa z
   zachowaniem właściwym dla siebie. Kontekst deleguje wywołania do bieżącego
   stanu, a stany same decydują o przejściach. Dobry, gdy stany mają dużo
   *zachowania*.
2. **Deklaratywna maszyna stanów (`StateMachine`):** stany, zdarzenia, warunki
   (guards) i akcje opisane jako dane. Dobra, gdy liczą się *przejścia*: workflow,
   statusy, UI.

## API

| Element | Opis |
|---|---|
| `State<Context>` | Klasa bazowa stanu: `this.context`, opcjonalne `onEnter()` i `onExit()`. |
| `StateContext<S>` | Klasa bazowa kontekstu: `state`, `transitionTo(next)`, `start()`, które uruchamia `onEnter` stanu początkowego. |
| `new StateMachine<S, E, C>(config)` / `createStateMachine` | Maszyna stanów: `state`, `context`, `send(event)`, `can(event)`, `events()`, `matches(...states)`, `subscribe(listener)`. |
| konfiguracja przejścia | `'cel'`, `{ target, guard?, action? }` albo tablica takich obiektów (pierwszy spełniony warunek wygrywa). Stany mają `onEnter` i `onExit`. |

## Przykład: cykl życia zamówienia (wariant klasyczny)

```ts
import { State, StateContext } from '@wembleyoz/patterns/state';

abstract class OrderState extends State<Order> {
  abstract readonly name: string;

  // Domyślnie operacja jest niedozwolona. Stany nadpisują tylko to, co mają wolno.
  pay(): void {
    throw new Error(`Nie można opłacić zamówienia w stanie „${this.name}”`);
  }
  ship(): void {
    throw new Error(`Nie można wysłać zamówienia w stanie „${this.name}”`);
  }
  cancel(): void {
    throw new Error(`Nie można anulować zamówienia w stanie „${this.name}”`);
  }
}

class NewOrder extends OrderState {
  readonly name = 'nowe';
  override pay() {
    this.context.paidAt = new Date();
    this.context.transitionTo(new PaidOrder());
  }
  override cancel() {
    this.context.transitionTo(new CancelledOrder());
  }
}

class PaidOrder extends OrderState {
  readonly name = 'opłacone';
  override ship() {
    this.context.transitionTo(new ShippedOrder());
  }
  override cancel() {
    console.log(`Zwrot pieniędzy za ${this.context.id}`);
    this.context.transitionTo(new CancelledOrder());
  }
}

class ShippedOrder extends OrderState {
  readonly name = 'wysłane';
  override onEnter() {
    console.log(`E-mail: zamówienie ${this.context.id} jest w drodze`);
  }
}

class CancelledOrder extends OrderState {
  readonly name = 'anulowane';
}

class Order extends StateContext<OrderState> {
  paidAt: Date | undefined;

  constructor(readonly id: string) {
    super(new NewOrder());
  }

  get status(): string {
    return this.state.name;
  }
  pay() {
    this.state.pay();
  }
  ship() {
    this.state.ship();
  }
  cancel() {
    this.state.cancel();
  }
}

const order = new Order('ZAM-42');
order.pay();
order.ship(); // 'E-mail: zamówienie ZAM-42 jest w drodze'
console.log(order.status); // 'wysłane'

try {
  order.cancel();
} catch (error) {
  console.log((error as Error).message); // 'Nie można anulować zamówienia w stanie „wysłane”'
}
```

## Przykład: publikacja artykułu (maszyna stanów)

Redaktor wysyła artykuł do moderacji, a administrator publikuje go od razu. Każde
przejście trafia do dziennika zdarzeń, a interfejs pokazuje tylko przyciski
dozwolone w bieżącym stanie.

```ts
import { createStateMachine } from '@wembleyoz/patterns/state';

type ArticleState = 'draft' | 'review' | 'published' | 'archived';
type ArticleEvent = 'SUBMIT' | 'APPROVE' | 'REJECT' | 'ARCHIVE';
type ArticleContext = { author: string; isAdmin: boolean; rejections: number };

const article = createStateMachine<ArticleState, ArticleEvent, ArticleContext>({
  initial: 'draft',
  context: { author: 'ola', isAdmin: false, rejections: 0 },
  states: {
    draft: {
      on: {
        SUBMIT: [
          { target: 'published', guard: (ctx) => ctx.isAdmin }, // administrator publikuje od razu
          { target: 'review' },
        ],
      },
    },
    review: {
      on: {
        APPROVE: 'published',
        REJECT: { target: 'draft', action: (ctx) => ctx.rejections++ },
      },
    },
    published: {
      onEnter: (ctx) => console.log(`Powiadomienie: artykuł autora ${ctx.author} jest online`),
      on: { ARCHIVE: 'archived' },
    },
    archived: {},
  },
});

const audit: string[] = [];
article.subscribe((to, from, event) => audit.push(`${from} --${event}--> ${to}`));

console.log(article.events()); // ['SUBMIT']: przyciski do pokazania w UI
console.log(article.send('APPROVE')); // false: zdarzenie niedozwolone w tym stanie, ignorowane

article.send('SUBMIT');
article.send('REJECT');
article.send('SUBMIT');
article.send('APPROVE'); // 'Powiadomienie: artykuł autora ola jest online'

console.log(article.state); // 'published'
console.log(article.context.rejections); // 1
console.log(audit);
// ['draft --SUBMIT--> review', 'review --REJECT--> draft', 'draft --SUBMIT--> review', 'review --APPROVE--> published']
```

## Przypadki użycia

- **Procesy biznesowe:** zamówienia, płatności, reklamacje, wnioski urlopowe.
- **Komponenty UI:** `idle → loading → success | error`, kreatory wieloetapowe,
  odtwarzacze multimediów.
- **Workflow dokumentów:** szkic, recenzja, publikacja, archiwum.
- **Gry:** stany postaci (chodzi, skacze, atakuje) i sztuczna inteligencja
  przeciwników.
- **Protokoły i połączenia:** TCP, WebSocket (łączenie, połączony, rozłączony,
  ponowne łączenie).

## Kiedy nie stosować

Gdy stany są dwa albo trzy i rzadko się zmieniają. Zwykłe pole `status` i jeden
`if` są wtedy czytelniejsze. Klasyczny wariant z klasami nie opłaca się, jeśli
stany prawie nie różnią się zachowaniem. W takim przypadku wystarczy `StateMachine`.

## Powiązane wzorce

- [Strategy](strategy.md) ma bardzo podobną budowę. Strategie są niezależne i
  wybiera je klient, a stany znają się nawzajem i same przełączają kontekst.
- [Flyweight](../structural/flyweight.md): bezstanowe obiekty stanów można
  współdzielić między wieloma kontekstami.
- [Command](command.md): zdarzenia maszyny stanów są często poleceniami
  wywoływanymi z UI.

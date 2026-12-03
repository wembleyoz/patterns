# @wembleyoz/patterns

Reużywalne, w pełni typowane klocki dla wszystkich **23 klasycznych wzorców
projektowych** (Gang of Four) w TypeScripcie, z [dokumentacją po polsku](docs/README.md).

Wzorce nie są tu wyłącznie przykładami do czytania. To gotowe klasy i funkcje do
użycia w prawdziwym kodzie: historia z cofaniem (`CommandHistory`), typowany
emiter zdarzeń (`TypedEmitter`), wartości wyliczane (`computed`), maszyna stanów
(`StateMachine`), lekser i interpreter dla własnych reguł i formuł
(`createLexer`, `createInterpreter`), dekoratory z cache i ponawianiem, proxy z
leniwym ładowaniem i wiele innych.

## Najważniejsze cechy

- **23 wzorce, każdy z osobnym importem:** `@wembleyoz/patterns/observer`,
  `@wembleyoz/patterns/command`… Importujesz tylko to, czego potrzebujesz
  (tree-shaking, `sideEffects: false`).
- **Bezpieczeństwo typów:** pełne wnioskowanie typów, wyczerpujące wizytory
  (brakujący przypadek to błąd kompilacji), typowane nazwy zdarzeń i ich danych.
- **Zero zależności** w czasie działania, ESM, Node.js 18+.
- **Dokumentacja po polsku:** każdy wzorzec wyjaśniony „po ludzku”, z problemem,
  rozwiązaniem, realistycznymi przykładami i przypadkami użycia.
- **Sprawdzona jakość:** testy jednostkowe (Vitest) dla każdego wzorca, ścisły tryb
  TypeScriptu, a wszystkie przykłady z dokumentacji są kompilowane w ramach testów.

## Instalacja

```bash
pnpm add @wembleyoz/patterns
```

```ts
import { Subject } from '@wembleyoz/patterns/observer';          // jeden wzorzec
import { CommandHistory } from '@wembleyoz/patterns/behavioral';  // cała kategoria
import { singleton, createVisitor } from '@wembleyoz/patterns';   // wszystko
```

## Szybki przegląd

```ts
import { CommandHistory, createCommand } from '@wembleyoz/patterns/command';
import { TypedEmitter } from '@wembleyoz/patterns/observer';
import { createStateMachine } from '@wembleyoz/patterns/state';
import { decorate, withMemo, withRetry } from '@wembleyoz/patterns/decorator';

// Cofnij / Ponów
const history = new CommandHistory({ limit: 100 });
history.execute(createCommand(() => editor.bold(), () => editor.unbold(), 'Pogrubienie'));
history.undo();

// Zdarzenia z typowanymi danymi
const events = new TypedEmitter<{ orderPlaced: { id: string; total: number } }>();
events.on('orderPlaced', ({ id, total }) => sendConfirmation(id, total));

// Statusy zamówienia jako maszyna stanów
const order = createStateMachine<'new' | 'paid' | 'shipped', 'PAY' | 'SHIP'>({
  initial: 'new',
  states: { new: { on: { PAY: 'paid' } }, paid: { on: { SHIP: 'shipped' } }, shipped: {} },
});
order.send('PAY');

// Funkcja z cache i ponawianiem
const getRate = decorate(fetchRate, withMemo(), withRetry({ retries: 3 }));
```

## Wzorce

| Kreacyjne | Strukturalne | Behawioralne |
|---|---|---|
| [Factory Method](docs/creational/factory-method.md) | [Adapter](docs/structural/adapter.md) | [Chain of Responsibility](docs/behavioral/chain-of-responsibility.md) |
| [Abstract Factory](docs/creational/abstract-factory.md) | [Bridge](docs/structural/bridge.md) | [Command](docs/behavioral/command.md) |
| [Builder](docs/creational/builder.md) | [Composite](docs/structural/composite.md) | [Interpreter](docs/behavioral/interpreter.md) |
| [Prototype](docs/creational/prototype.md) | [Decorator](docs/structural/decorator.md) | [Iterator](docs/behavioral/iterator.md) |
| [Singleton](docs/creational/singleton.md) | [Facade](docs/structural/facade.md) | [Mediator](docs/behavioral/mediator.md) |
| | [Flyweight](docs/structural/flyweight.md) | [Memento](docs/behavioral/memento.md) |
| | [Proxy](docs/structural/proxy.md) | [Observer](docs/behavioral/observer.md) |
| | | [State](docs/behavioral/state.md) |
| | | [Strategy](docs/behavioral/strategy.md) |
| | | [Template Method](docs/behavioral/template-method.md) |
| | | [Visitor](docs/behavioral/visitor.md) |

Nie wiesz, którego wzorca użyć? Zajrzyj do tabeli
[„Mam problem, którego wzorca użyć?”](docs/README.md#mam-problem-którego-wzorca-użyć).

## Rozwój

```bash
pnpm install
pnpm test            # testy jednostkowe (Vitest)
pnpm typecheck       # kompilator TypeScript, w tym testy typów (@ts-expect-error)
pnpm check:docs      # kompiluje każdy przykład z dokumentacji
pnpm build           # dist/ z plikami .d.ts
pnpm check:exports   # importuje każdą ścieżkę pakietu tak jak użytkownik
```

Struktura projektu:

```text
src/
  creational/   structural/   behavioral/   # jeden plik = jeden wzorzec
  shared/                                   # wspólne typy i narzędzia (deepClone, klucze cache)
test/                                       # testy, także przykłady użycia
docs/                                       # dokumentacja po polsku
scripts/                                    # sprawdzanie przykładów i eksportów
```

Nowy wzorzec dodajesz w czterech krokach: plik w `src/<kategoria>/`, wpis w
`index.ts` kategorii, wpis w `exports` w `package.json` i strona w `docs/`. Test
`test/exports.test.ts` pilnuje, żeby nie pominąć eksportu.

## Inspiracja

Katalog i układ wzorców nawiązują do klasycznej książki *Design Patterns* (Gamma,
Helm, Johnson, Vlissides) oraz serwisu refactoring.guru. Biblioteka obejmuje
wszystkie 23 wzorce z książki, także Interpretera, którego refactoring.guru nie
opisuje. Kod, przykłady i opisy są autorskie.

## Licencja

MIT

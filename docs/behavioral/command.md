# Command (Polecenie)

> Zamienia żądanie w samodzielny obiekt. Takie polecenie można zapisać w kolejce,
> zalogować, przekazać dalej albo cofnąć.

**Import:** `@wembleyoz/patterns/command` · **Kategoria:** behawioralne

## Po ludzku

Kelner zapisuje zamówienie na kartce i zanosi ją do kuchni, gdzie kucharz przygotowuje danie, kiedy ma czas. Zamówienie staje się „rzeczą”: można je odłożyć do kolejki, przekazać innemu kucharzowi albo anulować. Polecenie w programie to taka kartka. Zamiast od razu coś robić, zapisujemy prośbę jako osobny element. Dzięki temu łatwo zrobić np. przycisk „Cofnij”, bo program pamięta listę wykonanych kartek i umie każdą odwrócić.

## Problem

Edytor tekstu ma operację „Wytnij” dostępną z przycisku, menu i skrótu `Ctrl+X`.
Jeśli każdy z tych elementów sam wywołuje logikę, kod się powiela. Cofanie zmian
(undo) wymaga z kolei pamiętania, *co* zrobiono i *jak* to odwrócić. Bez wspólnej
struktury robi się z tego chaos.

## Rozwiązanie

Każda operacja to obiekt z metodą `execute()`, a jeśli da się ją cofnąć, także
`undo()`. Przyciski i skróty tylko uruchamiają polecenia. Historia (invoker)
przechowuje wykonane polecenia na stosie, więc cofanie i ponawianie sprowadza się do
operacji na stosach.

## API

| Element | Opis |
|---|---|
| `createCommand(execute, undo?, label?)` | Tworzy polecenie z funkcji. Z `undo` typ zawęża się do `UndoableCommand`. |
| `CommandHistory` | Wykonuje polecenia i prowadzi historię: `execute`, `undo`, `redo`, `canUndo`, `canRedo`, `peekUndo`, `peekRedo`, `clear`. Opcja `limit` ogranicza głębokość historii. |
| `MacroCommand` | Grupa poleceń wykonywana jako całość („wszystko albo nic”). Gdy któreś zawiedzie, wykonane wcześniej zostają cofnięte. |
| `Command` / `UndoableCommand` | Interfejsy dla własnych klas poleceń. |

## Przykład: edytor z cofaniem i ponawianiem

```ts
import { CommandHistory, createCommand, type UndoableCommand } from '@wembleyoz/patterns/command';

class TextEditor {
  text = '';
  clipboard = '';
}

function insertText(editor: TextEditor, value: string): UndoableCommand {
  let backup = '';
  return createCommand(
    () => {
      backup = editor.text;
      editor.text += value;
    },
    () => {
      editor.text = backup;
    },
    `Wpisz „${value}”`,
  );
}

function cut(editor: TextEditor, start: number, end: number): UndoableCommand {
  let backup = '';
  return createCommand(
    () => {
      backup = editor.text;
      editor.clipboard = editor.text.slice(start, end);
      editor.text = editor.text.slice(0, start) + editor.text.slice(end);
    },
    () => {
      editor.text = backup;
    },
    'Wytnij',
  );
}

const editor = new TextEditor();
const history = new CommandHistory({ limit: 100 });

history.execute(insertText(editor, 'Witaj, świecie'));
history.execute(cut(editor, 5, 14));
console.log(editor.text); // 'Witaj'
console.log(`Cofnij: ${history.peekUndo()?.label}`); // etykieta do menu: 'Cofnij: Wytnij'

history.undo();
console.log(editor.text); // 'Witaj, świecie'
history.redo();
console.log(editor.text); // 'Witaj'

// To samo polecenie można podpiąć pod przycisk, menu i skrót klawiszowy:
const shortcuts: Record<string, () => UndoableCommand> = {
  'Ctrl+X': () => cut(editor, 0, editor.text.length),
};
history.execute(shortcuts['Ctrl+X']!());
```

## Przykład: przelew jako operacja atomowa

`MacroCommand` grupuje polecenia. Jeśli obciążenie konta się uda, a uznanie nie,
obciążenie zostaje automatycznie cofnięte.

```ts
import { CommandHistory, MacroCommand, createCommand } from '@wembleyoz/patterns/command';

const balances = new Map([
  ['PL-001', 500],
  ['PL-002', 100],
  ['PL-003', 0],
]);
const closedAccounts = new Set(['PL-003']);

const changeBalance = (account: string, delta: number) =>
  createCommand(
    () => {
      if (closedAccounts.has(account)) throw new Error(`Konto ${account} jest zamknięte`);
      const balance = balances.get(account)!;
      if (balance + delta < 0) throw new Error(`Brak środków na koncie ${account}`);
      balances.set(account, balance + delta);
    },
    () => {
      balances.set(account, balances.get(account)! - delta);
    },
  );

const transfer = (from: string, to: string, amount: number) =>
  new MacroCommand([changeBalance(from, -amount), changeBalance(to, amount)], `Przelew ${amount} zł ${from} → ${to}`);

const history = new CommandHistory();

history.execute(transfer('PL-001', 'PL-002', 200));
console.log(balances); // PL-001: 300, PL-002: 300

try {
  history.execute(transfer('PL-001', 'PL-003', 100)); // obciążenie OK, uznanie się nie udaje
} catch (error) {
  console.log((error as Error).message); // 'Konto PL-003 jest zamknięte'
}
console.log(balances.get('PL-001')); // 300: obciążenie zostało wycofane

history.undo(); // cofnięcie pierwszego przelewu
console.log(balances); // PL-001: 500, PL-002: 100
```

## Przypadki użycia

- **Cofnij/Ponów:** edytory tekstu i grafiki, formularze, narzędzia do diagramów.
- **Akcje UI:** jedno polecenie podpięte pod przycisk, menu, skrót i paletę poleceń
  (jak `Ctrl+Shift+P` w VS Code).
- **Kolejki zadań:** polecenia serializowane i wykonywane później lub przez worker.
- **Operacje transakcyjne:** wiele kroków z automatycznym wycofaniem przy błędzie.
- **Makra i nagrywanie:** zapis sekwencji poleceń i ich ponowne odtworzenie.
- **CQRS:** polecenia jako jawne obiekty opisujące zamiar zmiany stanu.

## Kiedy nie stosować

Gdy operacja jest prostym wywołaniem bez cofania, kolejkowania i logowania. Wtedy
obiekt polecenia to tylko dodatkowa warstwa. Pamiętaj też, że `undo` musi być
naprawdę odwrotnością `execute`. Polecenia z efektami zewnętrznymi, takimi jak
wysłany e-mail, nie dają się cofnąć.

## Powiązane wzorce

- [Memento](memento.md) to alternatywny sposób na cofanie. Zamiast odwracać
  operację, przywraca zapisany stan. Oba wzorce często się łączą.
- [Chain of Responsibility](chain-of-responsibility.md) może przekazywać polecenia
  między handlerami.
- [Strategy](strategy.md): oba wzorce opakowują zachowanie w obiekt. Strategia
  opisuje *jak* coś zrobić, polecenie *co* zrobić.
- `MacroCommand` to [Composite](../structural/composite.md) złożony z poleceń.

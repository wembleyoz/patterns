# Memento (Pamiątka)

> Zapisuje i przywraca poprzedni stan obiektu bez ujawniania szczegółów jego
> budowy.

**Import:** `@wembleyoz/patterns/memento` · **Kategoria:** behawioralne

## Po ludzku

Przed trudną walką w grze robisz zapis. Jeśli przegrasz, wczytujesz go i wracasz dokładnie do tego momentu. Nie musisz wiedzieć, co gra przechowuje w środku, wystarczą przyciski „zapisz” i „wczytaj”. Pamiątka to taki zapis gry dla dowolnego elementu programu. Dzięki niej działają funkcje „Cofnij” i „Ponów” albo powrót do stanu sprzed nieudanej operacji.

## Problem

Edytor ma mieć funkcję „Cofnij”. Żeby cofnąć zmianę, trzeba wcześniej zapisać stan.
Jeśli robi to kod z zewnątrz, musi znać wszystkie, także prywatne, pola edytora, a
każda zmiana struktury edytora psuje zapis. Kopia przez referencję też nie wystarczy:
późniejsza zmiana obiektu zmieniłaby „zapisaną” wersję.

## Rozwiązanie

Obiekt (originator) sam tworzy swoją migawkę (memento) i sam z niej się przywraca.
Opiekun (caretaker) przechowuje historię migawek, ale nie zagląda do środka.
`@wembleyoz/patterns` robi głęboką kopię stanu przy zapisie i przy odczycie, więc migawki
są naprawdę niezmienne.

## API

| Element | Opis |
|---|---|
| `new Memento(state, label?)` | Niezmienna migawka: `getState()` zwraca świeżą głęboką kopię, a `createdAt` i `label` opisują zapis. |
| `Originator<S>` | Interfejs obiektu z historią: `save(label?)` i `restore(memento)`. |
| `Caretaker<S>` | Historia: `backup(label?)` *przed* zmianą, `undo()`, `redo()`, `canUndo`, `canRedo`, `history`, `clear()`. Opcja `limit` ogranicza liczbę migawek. |

## Przykład: edytor z historią zmian

```ts
import { Caretaker, Memento, type Originator } from '@wembleyoz/patterns/memento';

type EditorState = {
  text: string;
  cursor: number;
  formatting: { bold: boolean; fontSize: number };
};

class Editor implements Originator<EditorState> {
  #state: EditorState = { text: '', cursor: 0, formatting: { bold: false, fontSize: 12 } };

  type(text: string): void {
    this.#state.text = this.#state.text.slice(0, this.#state.cursor) + text + this.#state.text.slice(this.#state.cursor);
    this.#state.cursor += text.length;
  }

  setBold(bold: boolean): void {
    this.#state.formatting.bold = bold;
  }

  get text(): string {
    return this.#state.text;
  }

  save(label?: string): Memento<EditorState> {
    return new Memento(this.#state, label);
  }

  restore(memento: Memento<EditorState>): void {
    this.#state = memento.getState();
  }
}

const editor = new Editor();
const history = new Caretaker(editor, { limit: 50 });

history.backup('pusty dokument');
editor.type('Wzorce projektowe');
history.backup('tytuł');
editor.setBold(true);
editor.type(' w TypeScripcie');

console.log(history.history.map((m) => m.label)); // ['pusty dokument', 'tytuł']

history.undo();
console.log(editor.text); // 'Wzorce projektowe'
history.undo();
console.log(editor.text); // ''
history.redo();
console.log(editor.text); // 'Wzorce projektowe'
```

## Przykład: punkty kontrolne w grze i wycofanie nieudanej operacji

```ts
import { Caretaker, Memento, type Originator } from '@wembleyoz/patterns/memento';

type GameState = { level: number; hp: number; inventory: string[]; position: { x: number; y: number } };

class Game implements Originator<GameState> {
  state: GameState = { level: 1, hp: 100, inventory: ['miecz'], position: { x: 0, y: 0 } };

  save(label?: string) {
    return new Memento(this.state, label);
  }
  restore(memento: Memento<GameState>) {
    this.state = memento.getState();
  }
}

const game = new Game();
const checkpoints = new Caretaker(game, { limit: 3 }); // trzy ostatnie zapisy

game.state.level = 5;
game.state.inventory.push('mikstura');
checkpoints.backup('Przed walką z bossem');

game.state.hp = 0; // przegrana
game.state.inventory.length = 0;

checkpoints.undo(); // wczytanie punktu kontrolnego
console.log(game.state); // level: 5, hp: 100, inventory: ['miecz', 'mikstura']

// Ten sam mechanizm wycofuje nieudaną operację wieloetapową:
function applyRiskyChanges(apply: () => void) {
  checkpoints.backup('przed operacją');
  try {
    apply();
  } catch (error) {
    checkpoints.undo(); // stan wraca do sprzed operacji
    throw error;
  }
}
```

## Przypadki użycia

- **Cofnij/Ponów:** edytory tekstu, grafiki, arkusze, formularze.
- **Punkty kontrolne:** zapisy gry, kroki kreatora (wizarda) z przyciskiem „Wstecz”.
- **Wycofywanie zmian w pamięci:** stan sprzed operacji, do którego wracamy przy
  błędzie.
- **Podgląd zmian:** „Zastosuj” albo „Anuluj” w oknie ustawień.
- **Debugowanie w czasie (time travel):** jak w Redux DevTools, przeglądanie
  kolejnych stanów aplikacji.

## Kiedy nie stosować

Gdy stan jest duży, a zmiany częste. Pełna kopia przy każdej zmianie zużywa dużo
pamięci. Wtedy lepiej sprawdza się [Command](command.md), który pamięta tylko
*różnicę* (jak cofnąć zmianę), albo ustawienie rozsądnego `limit`. Stan powinien
być danymi, a nie połączeniami czy uchwytami do zasobów, bo tych nie da się
skopiować.

## Powiązane wzorce

- [Command](command.md) cofa przez odwrócenie operacji. Memento przywraca zapisany
  stan. Często się je łączy: polecenie zapisuje memento przed wykonaniem.
- [Prototype](../creational/prototype.md) też kopiuje obiekty, ale żeby tworzyć
  nowe, a nie przywracać stare.
- [Iterator](iterator.md): memento może zapamiętać pozycję w przechodzonej
  kolekcji.

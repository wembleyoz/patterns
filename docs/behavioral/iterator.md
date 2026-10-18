# Iterator

> Pozwala przechodzić elementy kolekcji bez ujawniania, jak jest zbudowana: lista,
> drzewo, graf czy strumień.

**Import:** `@wembleyoz/patterns/iterator` · **Kategoria:** behawioralne

## Po ludzku

Zwiedzasz muzeum z audioprzewodnikiem. Nie musisz znać planu budynku, po prostu słyszysz „przejdź do następnej sali”. Ten sam przewodnik może prowadzić różnymi trasami: najkrótszą, „tylko malarstwo” albo „najważniejsze dzieła”. Iterator to taki przewodnik po danych. Pozwala przejść po kolei przez elementy listy, drzewa folderów czy sieci znajomych, bez wiedzy o tym, jak są ułożone w środku.

## Problem

Kolekcje mają różne struktury: tablicę, drzewo, graf znajomych, stronicowane API.
Kod, który z nich korzysta, nie powinien znać szczegółów przechodzenia, a różne
sposoby przechodzenia (wszerz, w głąb) nie powinny być wbudowane w samą kolekcję.

## Rozwiązanie

JavaScript ma wzorzec wbudowany w język: protokół `Symbol.iterator` i generatory
(`function*`). Każda kolekcja może udostępnić iterator, a `for...of` działa z każdą.
Brakuje jednak wygodnych, **leniwych** operacji na dowolnych iterowalnych
kolekcjach. `@wembleyoz/patterns` je dodaje: `map`, `filter`, `take`, `chunk`, `zip` i inne.
Elementy są pobierane dopiero wtedy, gdy są potrzebne, więc działa to także na
nieskończonych sekwencjach.

## API

| Element | Opis |
|---|---|
| `iter(iterable)` / `new Iter(iterable)` | Opakowuje dowolną kolekcję: tablicę, `Set`, `Map`, generator albo własną klasę. |
| leniwe operacje | `map`, `filter`, `flatMap`, `take`, `skip`, `takeWhile`, `chunk`, `enumerate`, `zip` |
| operacje końcowe | `toArray`, `forEach`, `reduce`, `find`, `first`, `some`, `every`, `count` |
| `range(start, end?, step?)` | Sekwencja liczb: `range(3)` daje 0, 1, 2, a `range(10, 0, -3)` daje 10, 7, 4, 1. |

`Iter` można przechodzić wielokrotnie, o ile źródło na to pozwala. Obiekt generatora
(`gen()`) da się przejść tylko raz. Żeby przechodzić go wielokrotnie, przekaż obiekt
z `[Symbol.iterator]: () => gen()`.

## Przykład: własna kolekcja z kilkoma sposobami przechodzenia

Sieć społecznościowa udostępnia iteratory znajomych i „znajomych znajomych”. Kod
klienta nie wie, że w środku jest graf.

```ts
import { iter } from '@wembleyoz/patterns/iterator';

class SocialNetwork {
  readonly #friends = new Map<string, string[]>([
    ['ania', ['bartek', 'celina']],
    ['bartek', ['ania', 'darek', 'ewa']],
    ['celina', ['ania', 'franek']],
    ['darek', ['bartek']],
    ['ewa', ['bartek', 'gosia']],
    ['franek', ['celina']],
    ['gosia', ['ewa']],
  ]);

  /** Przejście grafu wszerz (BFS) z odległością od osoby startowej. */
  *network(person: string, maxDepth = Infinity): Generator<{ name: string; depth: number }> {
    const visited = new Set([person]);
    const queue = [{ name: person, depth: 0 }];
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]!;
      if (current.depth > 0) yield current;
      if (current.depth === maxDepth) continue;
      for (const friend of this.#friends.get(current.name) ?? []) {
        if (visited.has(friend)) continue;
        visited.add(friend);
        queue.push({ name: friend, depth: current.depth + 1 });
      }
    }
  }
}

const network = new SocialNetwork();

// „Osoby, które możesz znać”: znajomi znajomych, najwyżej 3 propozycje.
const suggestions = iter(network.network('ania', 2))
  .filter((person) => person.depth === 2)
  .map((person) => person.name)
  .take(3)
  .toArray();

console.log(suggestions); // ['darek', 'ewa', 'franek']
```

## Przykład: wysyłka newslettera partiami

API do wysyłki maili przyjmuje maksymalnie 100 adresów naraz. `chunk` dzieli listę,
a `enumerate` numeruje partie.

```ts
import { iter, range } from '@wembleyoz/patterns/iterator';

declare function sendBatch(recipients: string[]): Promise<void>;

const subscribers = range(1050).map((i) => `user${i}@example.com`);

for (const [index, batch] of iter(subscribers).chunk(100).enumerate()) {
  await sendBatch(batch);
  console.log(`Partia ${index + 1}: ${batch.length} adresów`);
}
// Partia 1: 100 adresów … Partia 11: 50 adresów

// Leniwość: z nieskończonej sekwencji pobieramy tylko tyle, ile trzeba.
function* fibonacci() {
  let [a, b] = [0, 1];
  for (;;) {
    yield a;
    [a, b] = [b, a + b];
  }
}
const firstBig = iter({ [Symbol.iterator]: fibonacci }).find((n) => n > 1000); // 1597
```

## Przykład: przechodzenie drzewa z modułu Composite

```ts
import { iter } from '@wembleyoz/patterns/iterator';
import { tree } from '@wembleyoz/patterns/composite';

const files = tree(
  { name: '/', size: 0 },
  tree({ name: 'src', size: 0 }, tree({ name: 'index.ts', size: 1200 }), tree({ name: 'app.ts', size: 5400 })),
  tree({ name: 'README.md', size: 800 }),
);

const biggestFiles = iter(files.walk('breadth-first'))
  .filter((node) => node.isLeaf)
  .map((node) => node.value)
  .toArray()
  .sort((a, b) => b.size - a.size);

console.log(biggestFiles.map((f) => f.name)); // ['app.ts', 'index.ts', 'README.md']
```

## Przypadki użycia

- **Duże zbiory danych:** przetwarzanie pliku linia po linii albo wyników zapytania
  bez ładowania wszystkiego do pamięci.
- **Partie (batching):** wysyłka do API z limitem liczby elementów na żądanie.
- **Struktury nieliniowe:** drzewa, grafy, macierze z różnymi sposobami
  przechodzenia.
- **Sekwencje generowane:** zakresy dat, identyfikatory, dane testowe.
- **Stronicowanie:** ukrycie numerów stron za jednym, ciągłym strumieniem elementów.

## Kiedy nie stosować

Dla małych tablic zwykłe `array.map().filter()` jest równie dobre i bardziej znane
w zespole. `Iter` przydaje się, gdy liczy się leniwość, gdy źródło nie jest tablicą
albo gdy potrzebujesz operacji typu `chunk`, `zip` czy `take` na dowolnej kolekcji.

## Powiązane wzorce

- [Composite](../structural/composite.md): iteratory służą do przechodzenia drzew.
  `walk()` zwraca generator.
- [Visitor](visitor.md) wykonuje operację na każdym elemencie przechodzonym przez
  iterator.
- [Memento](memento.md): zapamiętanie pozycji iteratora pozwala wrócić do niej
  później.

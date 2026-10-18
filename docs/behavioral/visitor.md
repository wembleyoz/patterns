# Visitor (Odwiedzający)

> Oddziela algorytmy od obiektów, na których działają. Nowe operacje (eksport do
> XML, liczenie pola, walidacja) dodajemy bez zmieniania klas elementów.

**Import:** `@wembleyoz/patterns/visitor` · **Kategoria:** behawioralne

## Po ludzku

Do firmy przychodzi doradca podatkowy. Odwiedza każdy dział i w każdym robi coś innego: w magazynie liczy towar, w księgowości sprawdza faktury, w kadrach przegląda umowy. Firma nie musi uczyć pracowników prawa podatkowego, bo ta wiedza jest w doradcy. Jutro może przyjść inspektor BHP z zupełnie inną listą kontrolną. Odwiedzający to taki zewnętrzny specjalista. Pozwala dodawać nowe operacje na danych, np. eksport do PDF, bez zmieniania samych danych.

## Problem

Mamy model kształtów albo węzłów drzewa składni. Co chwilę dochodzi nowa operacja:
eksport do XML, obliczanie pola, rysowanie, serializacja. Dopisywanie metody do
każdej klasy przy każdej operacji miesza odpowiedzialności. Z kolei `switch` po
typach rozsiany po kodzie łatwo przeoczyć, gdy pojawi się nowy typ elementu.

## Rozwiązanie

Operację umieszczamy w osobnym obiekcie z osobną obsługą dla każdego typu elementu.
W TypeScripcie najwygodniej robić to na **unii dyskryminowanej** (`type: 'circle' |
'rectangle'`). `createVisitor` wymaga obsługi każdego wariantu, więc brak przypadku
to błąd kompilacji. Dla klasycznych hierarchii klas jest też wariant z podwójną
dyspozycją (`accept(visitor)`).

## API

| Element | Opis |
|---|---|
| `createVisitor<T, R>(handlers)` | Zwraca `(node: T) => R`. `handlers` musi mieć funkcję dla każdej wartości `type`, a każda dostaje zawężony typ węzła. |
| `createVisitor(handlers, otherwise)` | Wariant częściowy: nieobsłużone typy trafiają do `otherwise`. |
| `visit(node, handlers)` | Jednorazowe odwiedzenie pojedynczego węzła. |
| `Visitable<V, R>` / `visitAll(elements, visitor)` | Klasyczna podwójna dyspozycja dla hierarchii klas. |

Typ musi mieć pole dyskryminujące o nazwie `type`.

## Przykład: operacje na kształtach

```ts
import { createVisitor, visit } from '@wembleyoz/patterns/visitor';

type Shape =
  | { type: 'dot'; x: number; y: number }
  | { type: 'circle'; x: number; y: number; radius: number }
  | { type: 'rectangle'; x: number; y: number; width: number; height: number };

const drawing: Shape[] = [
  { type: 'dot', x: 1, y: 1 },
  { type: 'circle', x: 5, y: 5, radius: 2 },
  { type: 'rectangle', x: 0, y: 0, width: 3, height: 4 },
];

// Operacja 1: eksport do XML. Kształty nie wiedzą o jej istnieniu.
const toXml = createVisitor<Shape, string>({
  dot: (d) => `<dot x="${d.x}" y="${d.y}"/>`,
  circle: (c) => `<circle x="${c.x}" y="${c.y}" r="${c.radius}"/>`,
  rectangle: (r) => `<rect x="${r.x}" y="${r.y}" w="${r.width}" h="${r.height}"/>`,
});
console.log(drawing.map(toXml).join('\n'));

// Operacja 2: pole powierzchni, jednorazowo przez visit()
const areas = drawing.map((shape) =>
  visit(shape, {
    dot: () => 0,
    circle: (c) => Math.PI * c.radius ** 2,
    rectangle: (r) => r.width * r.height,
  }),
);
const totalArea = areas.reduce((sum, area) => sum + area, 0);

// Wyczerpywalność: po dodaniu nowego kształtu do unii wszystkie wizytory
// bez jego obsługi przestaną się kompilować.
// @ts-expect-error: brakuje obsługi 'rectangle'
createVisitor<Shape, number>({ dot: () => 0, circle: () => 1 });

// Wariant częściowy z domyślną obsługą:
const isRound = createVisitor<Shape, boolean>({ circle: () => true }, () => false);
console.log(drawing.filter(isRound).length); // 1
```

## Przykład: interpreter wyrażeń (drzewo składni)

Rekurencyjne wizytory to podstawa kompilatorów, linterów i formaterów kodu. Tu ta
sama struktura danych obsługuje wydruk i obliczanie wartości.

```ts
import { createVisitor } from '@wembleyoz/patterns/visitor';

type Expr =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'add'; left: Expr; right: Expr }
  | { type: 'mul'; left: Expr; right: Expr };

const print: (e: Expr) => string = createVisitor<Expr, string>({
  num: (e) => String(e.value),
  var: (e) => e.name,
  add: (e) => `(${print(e.left)} + ${print(e.right)})`,
  mul: (e) => `${print(e.left)} * ${print(e.right)}`,
});

const evaluate = (variables: Record<string, number>) => {
  const run: (e: Expr) => number = createVisitor<Expr, number>({
    num: (e) => e.value,
    var: (e) => {
      const value = variables[e.name];
      if (value === undefined) throw new Error(`Nieznana zmienna: ${e.name}`);
      return value;
    },
    add: (e) => run(e.left) + run(e.right),
    mul: (e) => run(e.left) * run(e.right),
  });
  return run;
};

// 2 * (x + 3)
const expr: Expr = {
  type: 'mul',
  left: { type: 'num', value: 2 },
  right: { type: 'add', left: { type: 'var', name: 'x' }, right: { type: 'num', value: 3 } },
};

console.log(print(expr)); // '2 * (x + 3)'
console.log(evaluate({ x: 4 })(expr)); // 14
```

## Przykład: klasyczna podwójna dyspozycja

Gdy model to hierarchia klas, a nie unia, każdy element w `accept` woła metodę
wizytora przeznaczoną dla swojej klasy.

```ts
import { visitAll, type Visitable } from '@wembleyoz/patterns/visitor';

interface MapExporter {
  city(node: City): string;
  industry(node: Industry): string;
  sightseeing(node: Sightseeing): string;
}

class City implements Visitable<MapExporter, string> {
  constructor(
    readonly name: string,
    readonly population: number,
  ) {}
  accept(exporter: MapExporter) {
    return exporter.city(this);
  }
}

class Industry implements Visitable<MapExporter, string> {
  constructor(readonly sector: string) {}
  accept(exporter: MapExporter) {
    return exporter.industry(this);
  }
}

class Sightseeing implements Visitable<MapExporter, string> {
  constructor(readonly title: string) {}
  accept(exporter: MapExporter) {
    return exporter.sightseeing(this);
  }
}

const xmlExporter: MapExporter = {
  city: (c) => `<city name="${c.name}" population="${c.population}"/>`,
  industry: (i) => `<industry sector="${i.sector}"/>`,
  sightseeing: (s) => `<sight title="${s.title}"/>`,
};

const map = [new City('Kraków', 800_000), new Industry('IT'), new Sightseeing('Wawel')];
console.log(visitAll(map, xmlExporter));
```

## Przypadki użycia

- **Kompilatory, lintery, formatery:** przechodzenie drzewa składni (AST). Reguły
  ESLint i pluginy Babela to wizytory.
- **Eksport modelu:** ten sam dokument do PDF, HTML lub Markdown, każdy format jako
  osobny wizytor.
- **Obsługa zdarzeń i akcji:** reducer w Reduxie, obsługa wiadomości WebSocket według
  typu.
- **Metryki i analiza:** liczenie, walidacja i wyszukiwanie w złożonych
  strukturach.
- **Serializacja:** zamiana modelu domenowego na DTO, SQL albo zapytania API.

## Kiedy nie stosować

Gdy często dochodzą nowe *typy* elementów, a operacje są stałe. Każdy nowy typ
wymaga wtedy zmiany wszystkich wizytorów. Visitor najlepiej sprawdza się przy
stabilnym zestawie typów i rosnącej liczbie operacji.

## Powiązane wzorce

- [Composite](../structural/composite.md): wizytor często przechodzi drzewo
  kompozytu.
- [Iterator](iterator.md) dostarcza kolejne elementy, a wizytor wykonuje na nich
  operację.
- [Command](command.md): wizytor można traktować jak polecenie z osobną obsługą dla
  każdego typu obiektu.

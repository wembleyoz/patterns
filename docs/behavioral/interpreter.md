# Interpreter

> Zapisuje zdania małego języka jako drzewo wyrażeń i oblicza ich wartość w
> określonym kontekście.

**Import:** `@wembleyoz/patterns/interpreter` · **Kategoria:** behawioralne

## Po ludzku

Wpisujesz w Excelu formułę `=SUMA(A1:A3)*2`. To nie jest zwykły tekst, tylko zdanie
w małym języku. Excel najpierw rozbija je na kawałki (`SUMA`, `(`, `A1:A3`, `)`,
`*`, `2`), potem rozumie, co jest czym (najpierw suma, potem mnożenie), a na koniec
podstawia liczby z komórek i liczy wynik. Gdy zmienisz komórkę, ta sama formuła da
inny wynik. Interpreter działa tak samo: program rozumie zapis reguł, filtrów albo
formuł i potrafi je „wykonać” na konkretnych danych.

## Problem

Dział sprzedaży co tydzień prosi o nowe reguły: „pokaż książki droższe niż 40 zł”,
„rabat dla klientów z Polski, którzy kupili więcej niż 3 rzeczy”. Każda zmiana to
nowy `if` w kodzie, przegląd i wdrożenie. Pozwolić im wpisać regułę jako tekst?
`eval` jest niebezpieczny, bo wykona dowolny kod. Ręczne cięcie tekstu wyrażeniami
regularnymi szybko się sypie przy nawiasach, priorytetach operatorów i błędach w
zapisie.

## Rozwiązanie

Definiujesz mały język i przetwarzasz go w trzech krokach:

1. **Lekser** zamienia tekst na tokeny: liczby, napisy, nazwy pól, operatory.
2. **Parser** układa tokeny w drzewo wyrażeń zgodnie z gramatyką (nawiasy,
   priorytety: `and` wiąże mocniej niż `or`).
3. **Interpreter** przechodzi drzewo i oblicza wynik dla konkretnego kontekstu, np.
   produktu albo zestawu zmiennych.

Drzewo budujesz raz, a obliczasz je wiele razy dla różnych danych. Język potrafi
tylko to, co w nim zdefiniujesz, więc użytkownik nie wykona w nim niczego
niebezpiecznego.

## API

| Element | Opis |
|---|---|
| `createLexer(rules)` | Tworzy lekser z uporządkowanej listy reguł `{ type, pattern, skip? }`. Wygrywa pierwsza pasująca reguła, więc słowa kluczowe podaj przed nazwami. Zwraca funkcję `(tekst) => Token[]`. Typy tokenów są wnioskowane z reguł. |
| `Token<T>` | `{ type, text, position }`, gdzie `position` to pozycja znaku w tekście. |
| `TokenStream<T>` | Kursor dla parsera: `peek(offset?)`, `next()`, `match(type, text?)` (pobiera token tylko, gdy pasuje), `expect(type, text?)` (to samo, ale brak dopasowania to błąd), `expectEnd()`, `done`. |
| `ParseError` | Błąd leksera albo parsera z polem `position`, czyli miejscem błędu w tekście. |
| `createInterpreter<Node, Context, Result>(rules)` | Tworzy funkcję `(węzeł, kontekst) => wynik`. Każda reguła dostaje węzeł, kontekst i `evaluate` do obliczania dzieci. `evaluate(dziecko, nowyKontekst)` tworzy nowy zakres zmiennych. Brak reguły dla któregoś typu węzła to błąd kompilacji. |
| `Expression<C, R>` | Forma klasyczna: każdy węzeł to obiekt z metodą `interpret(context)`. |

## Przykład: filtry produktów pisane przez użytkownika

Użytkownik sklepu albo pracownik działu sprzedaży wpisuje regułę tekstem, np.
`kategoria = "książki" and (cena > 40 or not dostepny)`. Program sprawdza ją na
każdym produkcie.

```ts
import { createInterpreter, createLexer, ParseError, TokenStream } from '@wembleyoz/patterns/interpreter';

// 1. Lekser: tekst na tokeny
const lex = createLexer([
  { type: 'space', pattern: /\s+/, skip: true },
  { type: 'number', pattern: /\d+(\.\d+)?/ },
  { type: 'string', pattern: /"[^"]*"/ },
  { type: 'keyword', pattern: /(and|or|not)\b/ },
  { type: 'field', pattern: /[a-z_]+/ },
  { type: 'compare', pattern: /<=|>=|!=|=|<|>/ },
  { type: 'paren', pattern: /[()]/ },
]);

// 2. Drzewo wyrażeń i parser
type Value = number | string | boolean;
type Rule =
  | { type: 'literal'; value: Value }
  | { type: 'field'; name: string }
  | { type: 'compare'; op: string; left: Rule; right: Rule }
  | { type: 'logic'; op: 'and' | 'or'; left: Rule; right: Rule }
  | { type: 'not'; operand: Rule };

function parseRule(input: string): Rule {
  const tokens = new TokenStream(lex(input));

  const parseOr = (): Rule => {
    let left = parseAnd();
    while (tokens.match('keyword', 'or')) left = { type: 'logic', op: 'or', left, right: parseAnd() };
    return left;
  };
  const parseAnd = (): Rule => {
    let left = parseNot();
    while (tokens.match('keyword', 'and')) left = { type: 'logic', op: 'and', left, right: parseNot() };
    return left;
  };
  const parseNot = (): Rule =>
    tokens.match('keyword', 'not') ? { type: 'not', operand: parseNot() } : parseComparison();
  const parseComparison = (): Rule => {
    const left = parseOperand();
    const op = tokens.match('compare');
    return op ? { type: 'compare', op: op.text, left, right: parseOperand() } : left;
  };
  const parseOperand = (): Rule => {
    if (tokens.match('paren', '(')) {
      const inner = parseOr();
      tokens.expect('paren', ')');
      return inner;
    }
    const token = tokens.next();
    if (token.type === 'number') return { type: 'literal', value: Number(token.text) };
    if (token.type === 'string') return { type: 'literal', value: token.text.slice(1, -1) };
    if (token.type === 'field') return { type: 'field', name: token.text };
    throw new ParseError(`Nieoczekiwane "${token.text}" na pozycji ${token.position}`, token.position);
  };

  const rule = parseOr();
  tokens.expectEnd();
  return rule;
}

// 3. Interpreter: oblicza regułę dla konkretnego produktu
type Product = Record<string, Value>;

const matches = createInterpreter<Rule, Product, Value>({
  literal: (node) => node.value,
  field: (node, product) => {
    const value = product[node.name];
    if (value === undefined) throw new Error(`Nieznane pole: ${node.name}`);
    return value;
  },
  compare: (node, _product, evaluate) => {
    const a = evaluate(node.left);
    const b = evaluate(node.right);
    if (node.op === '=') return a === b;
    if (node.op === '!=') return a !== b;
    if (node.op === '<') return Number(a) < Number(b);
    if (node.op === '<=') return Number(a) <= Number(b);
    if (node.op === '>') return Number(a) > Number(b);
    return Number(a) >= Number(b);
  },
  logic: (node, _product, evaluate) =>
    node.op === 'and'
      ? Boolean(evaluate(node.left)) && Boolean(evaluate(node.right))
      : Boolean(evaluate(node.left)) || Boolean(evaluate(node.right)),
  not: (node, _product, evaluate) => !evaluate(node.operand),
});

// Użycie: regułę parsujemy raz, a sprawdzamy na wielu produktach.
const products: Product[] = [
  { nazwa: 'Wiedźmin', kategoria: 'książki', cena: 49.9, dostepny: true },
  { nazwa: 'Lalka', kategoria: 'książki', cena: 29.9, dostepny: false },
  { nazwa: 'Solaris', kategoria: 'książki', cena: 34.9, dostepny: true },
  { nazwa: 'Kubek', kategoria: 'akcesoria', cena: 45, dostepny: true },
];

const rule = parseRule('kategoria = "książki" and (cena > 40 or not dostepny)');
console.log(products.filter((product) => matches(rule, product) === true).map((p) => p.nazwa));
// ['Wiedźmin', 'Lalka']

// Błędy w zapisie mają dokładną pozycję, więc łatwo je pokazać w formularzu:
try {
  parseRule('cena > 40 and (dostepny');
} catch (error) {
  if (error instanceof ParseError) console.log(error.message, error.position);
  // 'Expected ")" but reached the end of input' 23
}
```

## Przykład: zmienne lokalne w kalkulatorze

Reguła interpretera może obliczyć dziecko w *nowym kontekście*. Tak powstają zmienne
lokalne, pętle albo wywołania funkcji. Tu wyrażenie `let` wprowadza zmienną widoczną
tylko w swoim ciele.

```ts
import { createInterpreter } from '@wembleyoz/patterns/interpreter';

type Expr =
  | { type: 'num'; value: number }
  | { type: 'ref'; name: string }
  | { type: 'add'; left: Expr; right: Expr }
  | { type: 'mul'; left: Expr; right: Expr }
  | { type: 'let'; name: string; value: Expr; body: Expr };

type Scope = ReadonlyMap<string, number>;

const calc = createInterpreter<Expr, Scope, number>({
  num: (node) => node.value,
  ref: (node, scope) => {
    const value = scope.get(node.name);
    if (value === undefined) throw new Error(`Nieznana zmienna: ${node.name}`);
    return value;
  },
  add: (node, _scope, evaluate) => evaluate(node.left) + evaluate(node.right),
  mul: (node, _scope, evaluate) => evaluate(node.left) * evaluate(node.right),
  let: (node, scope, evaluate) =>
    evaluate(node.body, new Map([...scope, [node.name, evaluate(node.value)]])),
});

// let netto = 100 in netto * (1 + vat)
const gross: Expr = {
  type: 'let',
  name: 'netto',
  value: { type: 'num', value: 100 },
  body: {
    type: 'mul',
    left: { type: 'ref', name: 'netto' },
    right: { type: 'add', left: { type: 'num', value: 1 }, right: { type: 'ref', name: 'vat' } },
  },
};

console.log(calc(gross, new Map([['vat', 0.23]]))); // 123
```

## Przykład: forma klasyczna z obiektami

W klasycznej wersji z książki każdy rodzaj wyrażenia to klasa, która sama wie, jak
się obliczyć. Drzewo składasz w kodzie, bez parsowania tekstu. To wygodne np. dla
reguł rabatowych budowanych w panelu administracyjnym.

```ts
import type { Expression } from '@wembleyoz/patterns/interpreter';

type Order = { country: string; items: number; total: number };
type Condition = Expression<Order, boolean>;

class CountryIs implements Condition {
  constructor(private readonly country: string) {}
  interpret(order: Order) {
    return order.country === this.country;
  }
}

class MinItems implements Condition {
  constructor(private readonly count: number) {}
  interpret(order: Order) {
    return order.items >= this.count;
  }
}

class AllOf implements Condition {
  constructor(private readonly conditions: Condition[]) {}
  interpret(order: Order) {
    return this.conditions.every((condition) => condition.interpret(order));
  }
}

const polishBulkDiscount = new AllOf([new CountryIs('PL'), new MinItems(3)]);

console.log(polishBulkDiscount.interpret({ country: 'PL', items: 4, total: 250 })); // true
console.log(polishBulkDiscount.interpret({ country: 'DE', items: 4, total: 250 })); // false
```

## Przypadki użycia

- **Wyszukiwarki i filtry:** zapytania w stylu `from:ania has:attachment` albo
  `status = "open" and priority > 2`.
- **Reguły biznesowe:** rabaty, uprawnienia i powiadomienia edytowane przez osoby
  nietechniczne, bez wdrażania nowego kodu.
- **Formuły i kalkulatory:** pola wyliczane w arkuszach, kalkulatory cen,
  konfiguratory produktów.
- **Flagi funkcji:** warunki typu `country = "PL" and appVersion >= 3`.
- **Szablony:** wstawianie danych do tekstu (`Cześć {{imie}}!`) z prostymi
  warunkami i pętlami.
- **Własne mini-języki (DSL):** konfiguracja, scenariusze testów, skrypty w grach.

## Kiedy nie stosować

Gdy język jest duży (dziesiątki konstrukcji, wiele poziomów priorytetów), ręczny
parser staje się trudny w utrzymaniu. Lepiej wtedy użyć generatora parserów albo
gotowego języka zapytań. Gdy reguły da się zapisać jako dane (np. JSON z
warunkami), często nie potrzebujesz własnej składni ani parsera. Nigdy nie zastępuj
interpretera wywołaniem `eval`: interpreter wykonuje tylko to, na co mu pozwolisz.

## Powiązane wzorce

- [Composite](../structural/composite.md): drzewo wyrażeń to kompozyt, w którym
  wyrażenie złożone (`and`, `+`) składa się z prostszych.
- [Visitor](visitor.md): `createInterpreter` to wizytor, który dodatkowo
  przekazuje kontekst i sam schodzi rekurencyjnie do dzieci. Na jednym drzewie możesz
  mieć kilka operacji: obliczanie, formatowanie, walidację.
- [Iterator](iterator.md): `TokenStream` to iterator po tokenach z podglądem
  następnego elementu.

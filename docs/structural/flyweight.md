# Flyweight (Pyłek)

> Mieści więcej obiektów w pamięci, bo współdzieli ich ciężką, niezmienną część
> (stan wewnętrzny) zamiast przechowywać ją w każdym obiekcie osobno.

**Import:** `@wembleyoz/patterns/flyweight` · **Kategoria:** strukturalne

## Po ludzku

W bibliotece jeden egzemplarz książki czyta po kolei wiele osób. Każdy czytelnik ma własną zakładkę, czyli pamięta, na której stronie skończył, ale nikt nie drukuje sobie osobnej książki. Pyłek robi to samo z danymi. Ciężkie, wspólne elementy, np. grafikę drzewa w grze, przechowuje raz i udostępnia wszystkim. Każdy obiekt pamięta tylko swoje drobne szczegóły, np. położenie. Dzięki temu sto tysięcy drzew zajmuje tyle pamięci, co kilka.

## Problem

Gra renderuje las złożony ze 100 000 drzew. Każde drzewo ma pozycję (lekką) oraz
gatunek, kolor i teksturę (ciężkie). Jeśli każdy obiekt trzyma własną kopię tekstury
o rozmiarze 64 KB, sam las zajmuje ponad 6 GB pamięci, choć gatunków jest tylko kilka.

## Rozwiązanie

Dzielimy stan obiektu na dwie części:

- **wewnętrzny** (intrinsic): niezmienny i wspólny dla wielu obiektów (gatunek,
  tekstura). Trzymamy go we współdzielonych pyłkach.
- **zewnętrzny** (extrinsic): unikalny dla każdego obiektu (pozycja). Zostaje w
  obiekcie i trafia do pyłka jako argument.

Fabryka pyłków zwraca istniejący pyłek dla znanego stanu albo tworzy nowy.

## API

| Element | Opis |
|---|---|
| `new FlyweightFactory(create, keyOf?)` | `create(state)` tworzy pyłek. `keyOf(state)` identyfikuje równe stany (domyślnie stabilny JSON, w którym kolejność kluczy nie ma znaczenia). |
| `get(state)` | Zwraca współdzielony pyłek, tworząc go przy pierwszym żądaniu. |
| `has(state)` / `size` / `clear()` | Sprawdzenie, liczba unikalnych pyłków, wyczyszczenie. |

## Przykład: las w grze

```ts
import { FlyweightFactory } from '@wembleyoz/patterns/flyweight';

// Pyłek: ciężki, niezmienny stan współdzielony przez wiele drzew.
class TreeType {
  readonly texture = new Uint8Array(64 * 1024); // 64 KB tekstury

  constructor(
    readonly species: string,
    readonly color: string,
  ) {}

  draw(x: number, y: number): string {
    return `${this.species} (${this.color}) w punkcie ${x.toFixed(0)},${y.toFixed(0)}`;
  }
}

const treeTypes = new FlyweightFactory((s: { species: string; color: string }) => new TreeType(s.species, s.color));

// Obiekt kontekstowy: lekki stan zewnętrzny i referencja do pyłka.
type Tree = { x: number; y: number; type: TreeType };

const forest: Tree[] = [];
for (let i = 0; i < 100_000; i++) {
  const kind = i % 3 === 0 ? { species: 'dąb', color: 'zielony' } : { species: 'brzoza', color: 'biały' };
  forest.push({ x: Math.random() * 1000, y: Math.random() * 1000, type: treeTypes.get(kind) });
}

console.log(forest.length); // 100000 drzew
console.log(treeTypes.size); // 2 tekstury: 128 KB zamiast ~6,4 GB
console.log(forest[0]!.type.draw(forest[0]!.x, forest[0]!.y));
```

## Przykład: współdzielone formatery `Intl`

Obiekty `Intl.NumberFormat` są kosztowne w tworzeniu. Tworzenie nowego formatera
przy każdym renderze listy produktów to częsty problem wydajnościowy.

```ts
import { FlyweightFactory } from '@wembleyoz/patterns/flyweight';

type PriceFormat = { locale: string; currency: string };

const formatters = new FlyweightFactory(
  ({ locale, currency }: PriceFormat) => new Intl.NumberFormat(locale, { style: 'currency', currency }),
  // Własny klucz jest szybszy niż domyślny JSON:
  ({ locale, currency }) => `${locale}|${currency}`,
);

function formatPrice(amount: number, locale: string, currency: string): string {
  return formatters.get({ locale, currency }).format(amount);
}

console.log(formatPrice(1999.9, 'pl-PL', 'PLN')); // '1999,90 zł'
console.log(formatPrice(25, 'de-DE', 'EUR')); // '25,00 €'
console.log(formatters.size); // 2, niezależnie od liczby wywołań
```

## Przypadki użycia

- **Gry i grafika:** cząsteczki, kafelki mapy, drzewa, pociski ze wspólną teksturą
  albo modelem 3D.
- **Edytory tekstu:** znaki współdzielą obiekt czcionki i stylu, a pozycja jest
  zewnętrzna.
- **Formatery i kolatory `Intl`, skompilowane wyrażenia regularne, szablony.**
- **Mapy:** tysiące markerów ze współdzielonymi ikonami i stylami.
- **Internowanie wartości:** jedna instancja na każdą unikalną wartość, np. tagi.

## Kiedy nie stosować

Gdy obiektów jest mało albo nie mają wspólnego, ciężkiego stanu. Wtedy wzorzec tylko
komplikuje kod. Pyłki muszą być **niezmienne**: zmiana współdzielonego obiektu
dotknęłaby wszystkich, którzy go używają.

## Powiązane wzorce

- [Singleton](../creational/singleton.md) to jedna instancja w ogóle. Flyweight to
  jedna instancja na każdy unikalny stan.
- [Composite](composite.md): liście drzewa mogą być pyłkami.
- [Proxy](proxy.md) z cache też unika powtarzania pracy, ale zapamiętuje *wyniki
  wywołań*, a nie współdzielone obiekty.

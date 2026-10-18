# Composite (Kompozyt)

> Układa obiekty w strukturę drzewa i pozwala traktować całe drzewo tak samo jak
> pojedynczy element.

**Import:** `@wembleyoz/patterns/composite` · **Kategoria:** strukturalne

## Po ludzku

Wysyłasz paczkę: jest w niej telefon i mniejsze pudełko, w którym są słuchawki i jeszcze mniejsze pudełko z kablem. Żeby poznać wartość przesyłki, nie rozpakowujesz wszystkiego ręcznie. Każde pudełko „wie”, ile warta jest jego zawartość, i przekazuje sumę wyżej. Kompozyt pozwala traktować całe pudełko tak samo jak pojedynczy przedmiot. Tak samo działają foldery i pliki na dysku albo struktura firmy: dział, zespół, pracownik.

## Problem

Zamówienie zawiera produkty i pudełka. Pudełka zawierają produkty i mniejsze
pudełka. Żeby policzyć cenę całości, trzeba wiedzieć, czy dany element jest
produktem, czy pudełkiem, i rekurencyjnie schodzić w głąb. Ten kod powtarza się
przy każdej nowej operacji: cenie, wadze, liście etykiet.

## Rozwiązanie

Liście i kontenery mają wspólny interfejs. W `@wembleyoz/patterns` jest to generyczny
`TreeNode<T>`, a operację na drzewie wyrażamy jako `fold`: każdy węzeł łączy swoją
wartość z wynikami dzieci. Liść dostaje pustą listę wyników, kontener listę wyników
swoich dzieci. Ta sama funkcja obsługuje oba przypadki.

## API

| Element | Opis |
|---|---|
| `tree(value, ...children)` | Skrót do budowania drzewa. |
| `TreeNode<T>` | Węzeł: `value`, `parent`, `children`, `isLeaf`, `isRoot`, `depth`, `root`. |
| `add(...nodes)` / `remove(node)` / `detach()` | Zmiana struktury. Przeniesienie węzła działa automatycznie, a próba utworzenia cyklu rzuca błąd. |
| `fold(combine)` | Redukcja od liści do korzenia, czyli „operacja kompozytu”. |
| `walk(order)` | Generator węzłów, `'depth-first'` (domyślnie) albo `'breadth-first'`. |
| `find(predicate)` / `map(fn)` | Wyszukiwanie i mapowanie na nowe drzewo o tym samym kształcie. |

## Przykład: wycena zamówienia

```ts
import { tree } from '@wembleyoz/patterns/composite';

type Item = { name: string; price: number };

const order = tree<Item>(
  { name: 'Zamówienie', price: 0 },
  tree({ name: 'Telefon', price: 2499 }, tree({ name: 'Ładowarka', price: 99 })),
  tree(
    { name: 'Pudełko', price: 5 },
    tree({ name: 'Słuchawki', price: 399 }),
    tree({ name: 'Małe pudełko', price: 2 }, tree({ name: 'Kabel USB-C', price: 49 })),
  ),
);

// Ta sama operacja dla liścia i kontenera: własna cena + suma dzieci.
const total = order.fold<number>((item, children) => item.price + children.reduce((sum, c) => sum + c, 0));
console.log(total); // 3053

// Wydruk struktury z wcięciami:
for (const node of order.walk()) {
  console.log(`${'  '.repeat(node.depth)}${node.value.name}`);
}

const cable = order.find((node) => node.value.name === 'Kabel USB-C');
console.log(cable?.depth); // 3
```

## Przykład: menu nawigacji renderowane do HTML

```ts
import { tree } from '@wembleyoz/patterns/composite';

type MenuItem = { label: string; href?: string };

const menu = tree<MenuItem>(
  { label: 'root' },
  tree({ label: 'Start', href: '/' }),
  tree<MenuItem>(
    { label: 'Produkty' },
    tree({ label: 'Laptopy', href: '/laptopy' }),
    tree({ label: 'Telefony', href: '/telefony' }),
  ),
  tree({ label: 'Kontakt', href: '/kontakt' }),
);

const html = menu.fold<string>((item, children, node) => {
  const submenu = children.length > 0 ? `<ul>${children.join('')}</ul>` : '';
  if (node.isRoot) return submenu;
  const label = item.href ? `<a href="${item.href}">${item.label}</a>` : `<span>${item.label}</span>`;
  return `<li>${label}${submenu}</li>`;
});

// Drzewo można przebudowywać: przenieś „Kontakt” do „Produktów”.
const contact = menu.find((node) => node.value.label === 'Kontakt')!;
menu.children[1]!.add(contact); // węzeł sam odłącza się od poprzedniego rodzica

// map tworzy nowe drzewo o tym samym kształcie, np. same etykiety:
const labels = menu.map((item) => item.label);
console.log([...labels]); // ['root', 'Start', 'Produkty', 'Laptopy', 'Telefony', 'Kontakt']
```

## Przypadki użycia

- **System plików:** foldery i pliki, np. łączny rozmiar katalogu.
- **Drzewa komponentów UI:** zagnieżdżone komponenty, layouty, DOM.
- **Menu i nawigacja:** wielopoziomowe menu, okruszki (breadcrumbs).
- **Struktura organizacyjna:** działy i pracownicy, np. łączny budżet działu.
- **Zestawienia materiałów (BOM):** koszt produktu z podzespołów.
- **Wątki komentarzy, kategorie produktów, drzewa składni (AST).**

## Kiedy nie stosować

Gdy struktura jest płaska albo zawsze dwupoziomowa. Wtedy tablica albo mapa są
prostsze. Kompozyt opłaca się przy dowolnej głębokości zagnieżdżenia.

## Powiązane wzorce

- [Iterator](../behavioral/iterator.md) przechodzi drzewo: `walk()` zwraca
  generator, który można łączyć z `iter()`.
- [Visitor](../behavioral/visitor.md) wykonuje różne operacje na elementach drzewa
  różnych typów.
- [Builder](../creational/builder.md) pomaga budować złożone drzewa krok po kroku.
- [Decorator](decorator.md) ma podobną budowę rekurencyjną, ale opakowuje jeden
  obiekt zamiast grupować wiele.

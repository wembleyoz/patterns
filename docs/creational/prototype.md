# Prototype (Prototyp)

> Nowe obiekty tworzymy przez kopiowanie istniejących, gotowych instancji. Nie
> budujemy ich od zera i nie zależymy od ich klas.

**Import:** `@wembleyoz/patterns/prototype` · **Kategoria:** kreacyjne

## Po ludzku

Kiedy potrzebujesz drugiej, podobnej umowy, nie piszesz jej od zera. Robisz kopię poprzedniej i zmieniasz datę. Prototyp to taka kserokopiarka dla elementów programu: zamiast mozolnie budować coś od nowa, bierzemy gotowy, dobrze przygotowany wzór i robimy z niego wierną, niezależną kopię. Zmiany w kopii nie psują oryginału.

## Problem

Chcemy zrobić dokładną kopię obiektu. Skopiowanie pól „z zewnątrz” nie zadziała, bo
część z nich może być prywatna. Często znamy też tylko interfejs obiektu, a nie jego
klasę. W JavaScripcie dochodzi trzeci problem: `structuredClone` i `{ ...obj }`
gubią klasę. Kopia `Circle` przestaje być `instanceof Circle` i traci metody.

## Rozwiązanie

To obiekt sam wie, jak się skopiować: ma metodę `clone()`. `@wembleyoz/patterns` daje
gotowe, głębokie klonowanie, które zachowuje klasę, obsługuje cykle, `Map`, `Set`,
`Date` i `RegExp`. Do tego rejestr gotowych prototypów, z którego tworzymy kopie
po nazwie.

## API

| Element | Opis |
|---|---|
| `Cloneable` | Klasa bazowa. Daje metodę `clone(): this` (głęboka kopia z zachowaniem klasy). |
| `PrototypeRegistry<K, T>` | Katalog prototypów: `register`, `create(key)` (zwraca nową kopię), `has`, `keys`, `unregister`. |
| `deepClone(value)` | Głęboka kopia dowolnej wartości z zachowaniem prototypów. |
| `Prototype<T>` / `isPrototype` | Interfejs `{ clone(): T }` i strażnik typu. |

## Przykład: kształty w edytorze graficznym

```ts
import { Cloneable, PrototypeRegistry } from '@wembleyoz/patterns/prototype';

class Shape extends Cloneable {
  x = 0;
  y = 0;
  color = 'black';
  tags: string[] = [];

  moveTo(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
}

class Circle extends Shape {
  radius = 1;
}

class Rectangle extends Shape {
  width = 1;
  height = 1;
}

const original = new Circle();
original.radius = 10;
original.tags.push('logo');

const copy = original.clone(); // typ: Circle
copy.tags.push('kopia');

console.log(copy instanceof Circle); // true: klasa i metody zostały zachowane
console.log(original.tags); // ['logo']: kopia jest głęboka

// Paleta gotowych elementów, np. w panelu bocznym edytora.
const palette = new PrototypeRegistry<string, Shape>()
  .register('duże czerwone koło', Object.assign(new Circle(), { radius: 50, color: 'red' }))
  .register('przycisk', Object.assign(new Rectangle(), { width: 120, height: 40, color: 'blue' }));

// Każde przeciągnięcie z palety tworzy niezależną kopię.
const okButton = palette.create('przycisk').moveTo(10, 10);
const cancelButton = palette.create('przycisk').moveTo(140, 10);
```

## Przykład: „Duplikuj fakturę”

`deepClone` działa na zwykłych danych, nie tylko na klasach. Nowa faktura powstaje z
poprzedniej, a oryginał zostaje nietknięty.

```ts
import { deepClone } from '@wembleyoz/patterns/prototype';

interface Invoice {
  number: string;
  issuedAt: Date;
  buyer: { name: string; taxId: string };
  items: { name: string; qty: number; netPrice: number }[];
  meta: Map<string, string>;
}

const october: Invoice = {
  number: 'FV/2026/10/001',
  issuedAt: new Date('2026-10-01'),
  buyer: { name: 'ACME sp. z o.o.', taxId: '1234567890' },
  items: [{ name: 'Abonament', qty: 1, netPrice: 499 }],
  meta: new Map([['waluta', 'PLN']]),
};

const november = deepClone(october);
november.number = 'FV/2026/11/001';
november.issuedAt = new Date('2026-11-01');
november.items[0]!.qty = 2;

console.log(october.items[0]!.qty); // 1: oryginał bez zmian
console.log(november.meta.get('waluta')); // 'PLN': Map też została skopiowana
```

## Przykład: własne `clone()` dla pól prywatnych

Żadne ogólne klonowanie nie skopiuje pól `#private`, bo JavaScript na to nie
pozwala. Taka klasa implementuje `clone()` sama i decyduje, co skopiować.

```ts
import { PrototypeRegistry, type Prototype } from '@wembleyoz/patterns/prototype';

class ApiClient implements Prototype<ApiClient> {
  readonly #token: string;

  constructor(
    token: string,
    readonly baseUrl: string,
    readonly headers: Record<string, string> = {},
  ) {
    this.#token = token;
  }

  clone(): ApiClient {
    return new ApiClient(this.#token, this.baseUrl, { ...this.headers });
  }
}

const clients = new PrototypeRegistry<'prod' | 'sandbox', ApiClient>()
  .register('prod', new ApiClient('prod-token', 'https://api.example.com'))
  .register('sandbox', new ApiClient('test-token', 'https://sandbox.example.com', { 'X-Debug': '1' }));

const client = clients.create('sandbox');
```

## Przypadki użycia

- **Edytory:** funkcje „Duplikuj” i „Kopiuj/Wklej” dla kształtów, slajdów i rekordów.
- **Gry:** przeciwnicy, pociski i przedmioty tworzone z prekonfigurowanych szablonów.
- **Kosztowna inicjalizacja:** obiekt, który długo się konfiguruje (np. sparsowany
  szablon), tworzymy raz, a potem tylko klonujemy.
- **Formularze:** edycja kopii danych z możliwością anulowania bez wpływu na oryginał.
- **Dane testowe:** bazowy obiekt klonowany i modyfikowany w każdym teście.

## Kiedy nie stosować

Gdy obiekt trzyma zasoby, których nie da się skopiować: połączenia, uchwyty plików,
timery. Klon współdzieliłby taki zasób z oryginałem albo działał błędnie. Wtedy
napisz własne `clone()` albo użyj [fabryki](factory-method.md).

## Powiązane wzorce

- [Factory Method](factory-method.md) tworzy obiekty przez dziedziczenie. Prototype
  tworzy je przez kopiowanie.
- [Memento](../behavioral/memento.md) też tworzy kopie, ale żeby przywracać
  poprzedni stan, a nie żeby tworzyć nowe obiekty.
- Głębokie klonowanie przydaje się przy kopiowaniu drzew
  [Composite](../structural/composite.md).

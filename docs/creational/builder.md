# Builder (Budowniczy)

> Złożony obiekt budujemy krok po kroku. Ten sam proces budowy (przepis) może dać
> różne wyniki.

**Import:** `@wembleyoz/patterns/builder` · **Kategoria:** kreacyjne

## Po ludzku

Zamawiasz kanapkę w barze. Nie wypełniasz formularza z dwudziestoma polami naraz, tylko mówisz po kolei: „pieczywo pełnoziarniste, kurczak, ser, bez cebuli”. Sprzedawca pilnuje, żeby kanapka miała chleb, i sam dokłada to, co jest standardem. Bar ma też gotowe zestawy, np. „kanapkę dnia”, składane z tych samych kroków. Budowniczy to taki sprzedawca: pomaga złożyć skomplikowaną rzecz krok po kroku i sprawdza, czy niczego nie brakuje.

## Problem

Konstruktor z dziesięcioma parametrami, z których większość jest opcjonalna:
`new Car(2, 'sport', true, false, null, undefined, true)`. Nie wiadomo, co oznacza
`true` na trzeciej pozycji. Łatwo pomylić kolejność, a walidacja jest rozsiana po
kodzie.

## Rozwiązanie

Budowę wydzielamy do osobnego obiektu z metodami nazwanymi jak kroki:
`.set('seats', 2).set('engine', 'sport')`. Builder zna wartości domyślne, pola
wymagane i reguły poprawności. Obiekt *Director* przechowuje gotowe przepisy, np.
„auto sportowe” albo „auto miejskie”.

## API

| Element | Opis |
|---|---|
| `ObjectBuilder<T>` | Uniwersalny, typowany builder obiektów: `set`, `merge`, `get`, `reset`, `build`. |
| opcje `ObjectBuilder` | `defaults` to wartości startowe, `required` lista pól wymaganych, `validate(obj)` rzuca wyjątek przy błędnych danych. |
| `Builder<T>` | Interfejs dla własnych builderów: `build()` i opcjonalny `reset()`. |
| `Director<B>` | Uruchamia przepisy: `make(recipe)` wykonuje `reset()`, potem kroki przepisu, potem `build()`. |
| `Recipe<B>` | Typ przepisu: `(builder: B) => void`. |

## Przykład: konfiguracja samochodu

```ts
import { Director, ObjectBuilder } from '@wembleyoz/patterns/builder';

interface Car {
  seats: number;
  engine: 'benzynowy' | 'elektryczny' | 'sportowy';
  gps: boolean;
  tripComputer: boolean;
}

const carBuilder = new ObjectBuilder<Car>({
  defaults: { gps: false, tripComputer: false },
  required: ['seats', 'engine'],
  validate: (car) => {
    if (car.seats < 1 || car.seats > 9) throw new Error('Samochód osobowy ma od 1 do 9 miejsc');
  },
});

const myCar = carBuilder.set('seats', 5).set('engine', 'elektryczny').set('gps', true).build();
// { seats: 5, engine: 'elektryczny', gps: true, tripComputer: false }

// Director przechowuje gotowe przepisy: ten sam proces, różne wyniki.
const director = new Director(carBuilder);
const sportsCar = director.make((b) => b.set('seats', 2).set('engine', 'sportowy').set('tripComputer', true));
const cityCar = director.make((b) => b.merge({ seats: 4, engine: 'elektryczny' }));

// Brak wymaganego pola zatrzymuje budowę:
try {
  carBuilder.reset().set('seats', 2).build();
} catch (error) {
  console.log((error as Error).message); // 'Missing required field(s): engine'
}

// Typy pilnują poprawnych wartości:
// @ts-expect-error: 'diesel' nie jest dozwolonym typem silnika
carBuilder.set('engine', 'diesel');
```

## Przykład: własny builder zapytań SQL

`ObjectBuilder` wystarcza dla płaskich danych. Kiedy kroki mają własną logikę, np.
numerowanie parametrów zapytania, piszemy builder z metodami domenowymi i
implementujemy interfejs `Builder`.

```ts
import { Director, type Builder } from '@wembleyoz/patterns/builder';

interface Query {
  sql: string;
  params: unknown[];
}

class SelectBuilder implements Builder<Query> {
  #table = '';
  #columns: string[] = ['*'];
  #conditions: string[] = [];
  #params: unknown[] = [];
  #limit: number | undefined;

  from(table: string): this {
    this.#table = table;
    return this;
  }

  select(...columns: string[]): this {
    this.#columns = columns;
    return this;
  }

  /** `?` jest zamieniany na kolejny numerowany parametr: $1, $2… */
  where(condition: string, value: unknown): this {
    this.#params.push(value);
    this.#conditions.push(condition.replace('?', `$${this.#params.length}`));
    return this;
  }

  limit(count: number): this {
    this.#limit = count;
    return this;
  }

  reset(): void {
    this.#table = '';
    this.#columns = ['*'];
    this.#conditions = [];
    this.#params = [];
    this.#limit = undefined;
  }

  build(): Query {
    if (!this.#table) throw new Error('Brak tabeli: wywołaj from()');
    let sql = `SELECT ${this.#columns.join(', ')} FROM ${this.#table}`;
    if (this.#conditions.length > 0) sql += ` WHERE ${this.#conditions.join(' AND ')}`;
    if (this.#limit !== undefined) sql += ` LIMIT ${this.#limit}`;
    return { sql, params: [...this.#params] };
  }
}

const query = new SelectBuilder()
  .from('orders')
  .select('id', 'total')
  .where('status = ?', 'paid')
  .where('total > ?', 100)
  .limit(10)
  .build();
// { sql: 'SELECT id, total FROM orders WHERE status = $1 AND total > $2 LIMIT 10', params: ['paid', 100] }

// Przepisy wielokrotnego użytku, np. w module raportów:
const recentPaidOrders = (b: SelectBuilder) => b.from('orders').where('status = ?', 'paid').limit(20);
const director = new Director(new SelectBuilder());
const report: Query = director.make(recentPaidOrders);
```

## Przypadki użycia

- **Dane testowe (fixtures):** `userBuilder().set('role', 'admin').build()` z
  sensownymi domyślnymi wartościami. Test ustawia tylko to, co dla niego istotne.
- **Zapytania:** buildery SQL, filtrów Elasticsearch czy parametrów API.
- **Żądania HTTP:** nagłówki, query string, body i timeouty składane krok po kroku.
- **Obiekty konfiguracji:** opcje bibliotek z wieloma polami opcjonalnymi i walidacją.
- **Dokumenty:** e-maile, faktury PDF, raporty HTML składane z sekcji. Director
  trzyma szablony typu „faktura krajowa” czy „faktura zagraniczna”.

## Kiedy nie stosować

Gdy obiekt ma dwa lub trzy pola. Wtedy literał obiektu `{ seats: 2, engine: 'sportowy' }`
jest prostszy i równie bezpieczny w TypeScripcie.

## Powiązane wzorce

- [Abstract Factory](abstract-factory.md) od razu zwraca gotowe produkty. Builder
  pozwala wykonać kilka kroków przed `build()`.
- Builder często buduje drzewa [Composite](../structural/composite.md).
- [Prototype](prototype.md): zamiast budować od zera, można sklonować gotowy obiekt
  i zmienić kilka pól.

# Strategy (Strategia)

> Definiuje rodzinę wymiennych algorytmów, umieszcza każdy w osobnym obiekcie i
> pozwala przełączać się między nimi w trakcie działania programu.

**Import:** `@wembleyoz/patterns/strategy` · **Kategoria:** behawioralne

## Po ludzku

Na lotnisko możesz dojechać taksówką, autobusem albo rowerem. Cel jest ten sam, różni się sposób, a wybierasz go w zależności od budżetu, pogody i czasu. W każdej chwili możesz też zmienić zdanie. Strategia w programie to zestaw wymiennych sposobów na zrobienie tej samej rzeczy, np. policzenie kosztu dostawy. Jeden z nich wybieramy w trakcie działania programu.

## Problem

Sklep liczy koszt dostawy. Najpierw jest tylko kurier, potem dochodzi paczkomat,
odbiór osobisty i dostawa zagraniczna. Funkcja `calculateShipping` zamienia się w
ogromny `switch`, w którym zmiana jednej metody grozi zepsuciem innej, a testowanie
wymaga przejścia przez wszystkie gałęzie.

## Rozwiązanie

Każdy algorytm to osobna funkcja (strategia) o wspólnej sygnaturze. Kontekst
przechowuje strategie pod nazwami i deleguje do wybranej. Nowa metoda dostawy to
nowa funkcja. Pozostałych strategii i kontekstu nie trzeba ruszać, a każdą strategię
testuje się osobno.

## API

| Element | Opis |
|---|---|
| `new StrategyContext(strategies, initial)` | Kontekst z nazwanymi strategiami. Nazwy i sygnatura są typowane. |
| `execute(...args)` | Wywołuje bieżącą strategię. |
| `use(key)` | Przełącza strategię. Zwraca kontekst, więc można pisać `ctx.use('x').execute(…)`. |
| `executeWith(key, ...args)` | Jednorazowo wywołuje wskazaną strategię bez zmiany wyboru. |
| `current` / `strategy` / `get(key)` / `set(key, fn)` / `keys()` | Bieżąca nazwa, bieżąca funkcja, pobranie, podmiana implementacji, lista nazw. |

## Przykład: koszt dostawy w sklepie

```ts
import { StrategyContext } from '@wembleyoz/patterns/strategy';

type Parcel = { weightKg: number; value: number; country: string };
type ShippingCost = (parcel: Parcel) => number;

const courier: ShippingCost = (p) => 15 + Math.max(0, p.weightKg - 5) * 2;
const parcelLocker: ShippingCost = (p) => (p.weightKg <= 25 ? 12.99 : Number.POSITIVE_INFINITY);
const pickup: ShippingCost = () => 0;
const international: ShippingCost = (p) => 60 + p.weightKg * 8 + p.value * 0.01;

const shipping = new StrategyContext({ courier, parcelLocker, pickup, international }, 'courier');

const parcel: Parcel = { weightKg: 8, value: 300, country: 'PL' };

console.log(shipping.execute(parcel)); // 21 (kurier)
console.log(shipping.use('parcelLocker').execute(parcel)); // 12.99

// Porównanie wszystkich opcji, np. do listy wyboru w koszyku:
const options = shipping
  .keys()
  .filter((key) => key !== 'international' || parcel.country !== 'PL')
  .map((key) => ({ method: key, price: shipping.executeWith(key, parcel) }))
  .sort((a, b) => a.price - b.price);

console.log(options); // pickup 0, parcelLocker 12.99, courier 21

// @ts-expect-error: nie ma takiej strategii
shipping.use('drone');
```

## Przykład: ceny według segmentu klienta i test A/B

Strategie można podmieniać w trakcie działania, np. włączając nowy algorytm
rabatowy tylko dla części klientów.

```ts
import { StrategyContext } from '@wembleyoz/patterns/strategy';

type Cart = { subtotal: number; itemsCount: number; customerSince: Date };
type Pricing = (cart: Cart) => number;

const pricing = new StrategyContext<'regular' | 'vip' | 'b2b', Pricing>(
  {
    regular: (cart) => cart.subtotal,
    vip: (cart) => cart.subtotal * 0.9,
    b2b: (cart) => (cart.itemsCount >= 50 ? cart.subtotal * 0.8 : cart.subtotal * 0.95),
  },
  'regular',
);

function priceFor(segment: 'regular' | 'vip' | 'b2b', cart: Cart): number {
  return Math.round(pricing.executeWith(segment, cart) * 100) / 100;
}

const cart: Cart = { subtotal: 1000, itemsCount: 3, customerSince: new Date('2020-01-01') };
console.log(priceFor('vip', cart)); // 900

// Test A/B: nowy algorytm dla VIP-ów (rabat rośnie ze stażem klienta).
const loyaltyVip: Pricing = (c) => {
  const years = new Date().getFullYear() - c.customerSince.getFullYear();
  return c.subtotal * (1 - Math.min(0.2, 0.05 + years * 0.01));
};
if (Math.random() < 0.5) pricing.set('vip', loyaltyVip);
```

## Przypadki użycia

- **Płatności i dostawy:** wybór metody przez użytkownika w koszyku.
- **Ceny i rabaty:** segmenty klientów, promocje sezonowe, testy A/B.
- **Sortowanie i ranking:** „trafność”, „cena rosnąco”, „najnowsze”.
- **Formaty i kompresja:** eksport do CSV, JSON lub XML. Gzip albo brotli zależnie
  od klienta.
- **Uwierzytelnianie:** hasło, OAuth, klucz API (jak strategie w Passport.js).
- **Polityki ponawiania:** stałe, liniowe albo wykładnicze opóźnienie.

## Kiedy nie stosować

Gdy algorytmy są dwa i nigdy się nie zmieniają. Wtedy wystarczy `if` albo
przekazanie funkcji jako argumentu. W TypeScripcie *każda* funkcja przyjmująca
callback jest już małą strategią. `StrategyContext` przydaje się, gdy strategie mają
nazwy, są wybierane w trakcie działania albo trzeba je wylistować.

## Powiązane wzorce

- [State](state.md) ma podobną budowę, ale stany same się przełączają i znają
  nawzajem. Strategie są niezależne, a wybiera je klient.
- [Template Method](template-method.md) zmienia *kroki* algorytmu przez
  dziedziczenie lub nadpisanie. Strategia wymienia *cały* algorytm przez kompozycję.
- [Command](command.md): polecenie mówi *co* zrobić, strategia *jak*.
- [Decorator](../structural/decorator.md) zmienia otoczkę obiektu. Strategia zmienia
  jego wnętrze.

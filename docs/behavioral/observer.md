# Observer (Obserwator)

> Mechanizm subskrypcji: wiele obiektów dostaje powiadomienie, gdy obserwowany obiekt
> się zmieni albo wyemituje zdarzenie.

**Import:** `@wembleyoz/patterns/observer` · **Kategoria:** behawioralne

## Po ludzku

Subskrybujesz kanał na YouTube i dostajesz powiadomienie, gdy pojawi się nowy film. Nie musisz codziennie sprawdzać kanału, a autor nie musi wiedzieć, kim jesteś, bo po prostu ogłasza nowość wszystkim subskrybentom. W każdej chwili możesz się wypisać. Obserwator działa tak samo: części programu „subskrybują” zdarzenia, np. złożenie zamówienia, i na nie reagują, a źródło zdarzenia nie musi ich znać.

## Problem

Klient czeka na nowy model telefonu. Albo codziennie sprawdza sklep (strata czasu),
albo sklep wysyła maile wszystkim (spam). W kodzie wygląda to podobnie. Po złożeniu
zamówienia trzeba wysłać e-mail, zaktualizować magazyn i statystyki. Jeśli serwis
zamówień woła te moduły bezpośrednio, zależy od każdego z nich, a dodanie kolejnej
reakcji wymaga jego edycji.

## Rozwiązanie

Obiekt obserwowany (subject) prowadzi listę subskrybentów i powiadamia ich o
zmianach. Nie wie, kim są ani co robią z informacją. Subskrybenci zapisują się i
wypisują w trakcie działania programu. Nowa reakcja to nowa subskrypcja, bez zmian w
źródle zdarzeń.

## API

| Element | Opis |
|---|---|
| `Subject<T>` | Strumień wartości: `subscribe(listener \| observer)` zwraca funkcję wypisania, a `notify(value)` powiadamia subskrybentów. Są też `unsubscribe`, `observerCount` i `clear`. |
| `ObservableValue<T>` | Wartość z powiadamianiem o zmianie: `value` (getter i setter), `modify(fn)`, `watch(listener)`, czyli subskrypcja z natychmiastowym wywołaniem bieżącą wartością. |
| `computed(sources, fn, equals?)` | Wartość wyliczana z innych wartości (`ComputedValue<T>`): przelicza się sama, gdy zmieni się któreś źródło, i powiadamia tylko wtedy, gdy wynik naprawdę się zmienił. Ma `value` (tylko do odczytu), `subscribe`, `watch` i `dispose()`, które odłącza ją od źródeł. |
| `TypedEmitter<Events>` | Nazwane zdarzenia z typowanymi danymi: `on`, `once`, `off`, `emit`, `listenerCount`, `clear`. |
| `Observer<T>` | Klasyczny interfejs obiektowy `{ update(value) }`. |

Błąd w jednym subskrybencie nie blokuje pozostałych. Wszyscy zostają powiadomieni,
a błędy są rzucane dopiero na końcu (kilka błędów razem jako `AggregateError`).

## Przykład: powiadomienia o dostępności produktu

```ts
import { Subject, type Observer } from '@wembleyoz/patterns/observer';

type StockUpdate = { product: string; available: number };

const stock = new Subject<StockUpdate>();

// Subskrybent funkcyjny:
const stopEmails = stock.subscribe(({ product, available }) => {
  if (available > 0) console.log(`E-mail: ${product} znów dostępny!`);
});

// Subskrybent obiektowy, czyli klasyczny Observer:
class LowStockAlert implements Observer<StockUpdate> {
  update({ product, available }: StockUpdate) {
    if (available < 5) console.log(`Magazyn: kończy się ${product} (${available} szt.)`);
  }
}
stock.subscribe(new LowStockAlert());

stock.notify({ product: 'Telefon X', available: 3 });
// E-mail: Telefon X znów dostępny!
// Magazyn: kończy się Telefon X (3 szt.)

stopEmails(); // klient wypisał się z powiadomień
stock.notify({ product: 'Telefon X', available: 2 }); // tylko alert magazynowy
```

## Przykład: zdarzenia domenowe sklepu

Serwis zamówień emituje zdarzenia i nic nie wie o modułach, które na nie reagują.
Kompilator pilnuje nazw zdarzeń i kształtu danych.

```ts
import { TypedEmitter } from '@wembleyoz/patterns/observer';

type ShopEvents = {
  orderPlaced: { orderId: string; email: string; total: number; items: { sku: string; qty: number }[] };
  orderCancelled: { orderId: string; reason: string };
  storeClosed: void;
};

const events = new TypedEmitter<ShopEvents>();

class OrderService {
  place(email: string, items: { sku: string; qty: number }[], total: number): string {
    const orderId = `ZAM-${Date.now()}`;
    // … zapis do bazy …
    events.emit('orderPlaced', { orderId, email, total, items });
    return orderId;
  }
}

// Niezależne moduły, każdy w swoim pliku:
events.on('orderPlaced', ({ email, orderId }) => console.log(`[mailer] potwierdzenie ${orderId} do ${email}`));
events.on('orderPlaced', ({ items }) => items.forEach((i) => console.log(`[magazyn] -${i.qty} × ${i.sku}`)));
events.on('orderPlaced', ({ total }) => console.log(`[analityka] przychód +${total} zł`));
events.once('storeClosed', () => console.log('Sklep zamknięty, kończę przyjmowanie zamówień'));

new OrderService().place('ania@example.com', [{ sku: 'KAWA-1KG', qty: 2 }], 119.98);
events.emit('storeClosed'); // zdarzenie bez danych

// @ts-expect-error: brakuje pola 'reason'
events.emit('orderCancelled', { orderId: 'ZAM-1' });
```

## Przykład: reaktywny stan koszyka

`ObservableValue` przechowuje wartość i powiadamia tylko o *rzeczywistych*
zmianach. Na tym schemacie opierają się sygnały i store'y we frameworkach
frontendowych.

```ts
import { ObservableValue } from '@wembleyoz/patterns/observer';

type CartItem = { name: string; price: number; qty: number };

const cart = new ObservableValue<CartItem[]>([]);
const total = (items: CartItem[]) => items.reduce((sum, item) => sum + item.price * item.qty, 0);

// Np. odświeżenie ikony koszyka w nagłówku strony:
cart.watch((items) => console.log(`Koszyk: ${items.length} poz., razem ${total(items).toFixed(2)} zł`));
// od razu: 'Koszyk: 0 poz., razem 0.00 zł'

cart.modify((items) => [...items, { name: 'Kawa', price: 59.99, qty: 2 }]);
// 'Koszyk: 1 poz., razem 119.98 zł'

// Własne porównanie: motyw zmieniony na ten sam nie wywoła powiadomienia.
const theme = new ObservableValue('light');
theme.subscribe((value) => document.documentElement.dataset.theme = value);
theme.value = 'dark';
theme.value = 'dark'; // brak powiadomienia, bo wartość się nie zmieniła

declare const document: { documentElement: { dataset: Record<string, string> } };
```

## Przykład: wartości wyliczane w koszyku

Część wartości zależy od innych: cena brutto od netto i stawki VAT, darmowa dostawa
od ceny brutto. `computed` pilnuje, żeby były zawsze aktualne, a subskrybenci
dostają powiadomienie tylko wtedy, gdy wynik naprawdę się zmieni.

```ts
import { computed, ObservableValue } from '@wembleyoz/patterns/observer';

const net = new ObservableValue(80);
const vatRate = new ObservableValue(0.23);

const gross = computed([net, vatRate], (n, rate) => Math.round(n * (1 + rate) * 100) / 100);
const freeShipping = computed([gross], (g) => g >= 100);

freeShipping.watch((free) => console.log(free ? 'Darmowa dostawa!' : 'Dostawa 12,99 zł'));
// od razu: 'Dostawa 12,99 zł', bo brutto to 98.4 zł

net.value = 85; // brutto 104.55 zł, więc: 'Darmowa dostawa!'
net.value = 90; // brutto rośnie, ale darmowa dostawa nadal jest, więc brak powiadomienia
console.log(gross.value); // 110.7

// Gdy komponent przestaje istnieć, odłączamy wartości od źródeł:
freeShipping.dispose();
gross.dispose();
```

Zmiany rozchodzą się od razu, krok po kroku. Gdy dwie wartości wyliczane mają
wspólne źródło i obie trafiają do trzeciej, ta trzecia może przeliczyć się dwa razy.
Wynik końcowy jest poprawny, ale przy kosztownych obliczeniach warto o tym pamiętać.

## Przypadki użycia

- **Zdarzenia domenowe:** „zamówienie złożone” uruchamia e-mail, magazyn,
  analitykę i fakturę.
- **Stan UI:** odświeżanie widoków przy zmianie danych (sygnały, store'y, MVVM).
- **Pola wyliczane:** suma koszyka, podatek, poprawność formularza, liczba
  nieprzeczytanych wiadomości.
- **Powiadomienia:** subskrypcje newslettera, alerty, webhooki.
- **Czas rzeczywisty:** wiadomości z WebSocketa rozsyłane do wielu komponentów.
- **Haki dla wtyczek:** `beforeSave` i `afterSave`, na które zapisują się
  rozszerzenia.
- **Unieważnianie cache:** zmiana danych powiadamia warstwy pamięci podręcznej.

## Kiedy nie stosować

Gdy jest dokładnie jeden odbiorca i nie przewidujesz kolejnych. Bezpośrednie
wywołanie jest wtedy czytelniejsze. Uważaj też na wycieki pamięci: subskrypcje,
których nikt nie wypisuje, trzymają referencje do obiektów. Zawsze wołaj funkcję
zwróconą przez `subscribe` albo `on`, gdy komponent przestaje istnieć.

## Powiązane wzorce

- [Mediator](mediator.md) to centralny koordynator rozmów między komponentami.
  Observer to bezpośrednia subskrypcja zdarzeń konkretnego obiektu.
- [Chain of Responsibility](chain-of-responsibility.md) przekazuje żądanie po kolei,
  aż ktoś je obsłuży. Observer powiadamia wszystkich naraz.
- [Command](command.md): powiadomienia mogą zawierać obiekty poleceń.

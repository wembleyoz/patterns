# Dokumentacja @wembleyoz/patterns

Każdy z 23 klasycznych wzorców projektowych ma tu własną stronę. Strony mają taki
sam układ:

1. **Po ludzku:** wyjaśnienie na przykładzie z życia, zrozumiałe bez znajomości
   programowania.
2. **Problem i rozwiązanie:** jaki kłopot wzorzec rozwiązuje w kodzie i w jaki sposób.
3. **API:** co daje biblioteka.
4. **Przykłady:** kompletne fragmenty kodu z realistycznymi scenariuszami (sklep,
   płatności, edytor, gry…).
5. **Przypadki użycia:** gdzie wzorzec spotyka się w prawdziwych projektach.
6. **Kiedy nie stosować** i **powiązane wzorce.**

> Wszystkie przykłady z dokumentacji są sprawdzane przez kompilator TypeScript
> (`pnpm check:docs`), więc nie rozjeżdżają się z rzeczywistym API biblioteki.

## Czym są wzorce projektowe?

Wzorce projektowe to sprawdzone, nazwane rozwiązania problemów, które powtarzają się
przy pisaniu oprogramowania. To nie gotowy kod do skopiowania, tylko sposób
myślenia, trochę jak przepisy kulinarne: opisują składniki i kroki, a konkretne
danie przygotowujesz sam. Wspólne nazwy („tu użyjemy obserwatora”) pozwalają też
programistom szybko się porozumieć.

Klasyczny katalog 23 wzorców pochodzi z książki *Design Patterns* (tzw. „Gang of
Four”, 1994) i dzieli się na trzy grupy:

- **kreacyjne:** *jak tworzyć* obiekty elastycznie i bez zbędnych zależności,
- **strukturalne:** *jak składać* obiekty w większe całości,
- **behawioralne:** *jak obiekty współpracują* i dzielą się odpowiedzialnością.

## Wzorce kreacyjne

| Wzorzec | Po polsku | Jednym zdaniem |
|---|---|---|
| [Factory Method](creational/factory-method.md) | Metoda wytwórcza | Jedno miejsce decyduje, jaki obiekt powstaje, a reszta kodu zna tylko jego interfejs. |
| [Abstract Factory](creational/abstract-factory.md) | Fabryka abstrakcyjna | Tworzy całe rodziny pasujących do siebie obiektów. |
| [Builder](creational/builder.md) | Budowniczy | Składa złożony obiekt krok po kroku i sprawdza, czy niczego nie brakuje. |
| [Prototype](creational/prototype.md) | Prototyp | Tworzy nowe obiekty przez kopiowanie gotowego wzoru. |
| [Singleton](creational/singleton.md) | Singleton | Jedna, wspólna instancja dla całej aplikacji. |

## Wzorce strukturalne

| Wzorzec | Po polsku | Jednym zdaniem |
|---|---|---|
| [Adapter](structural/adapter.md) | Adapter | Przejściówka między niezgodnymi interfejsami. |
| [Bridge](structural/bridge.md) | Most | Rozdziela dwie zmieniające się niezależnie hierarchie, np. piloty i urządzenia. |
| [Composite](structural/composite.md) | Kompozyt | Drzewo, w którym grupę traktujemy tak samo jak pojedynczy element. |
| [Decorator](structural/decorator.md) | Dekorator | Nakłada na obiekt warstwy z nowym zachowaniem bez zmiany jego kodu. |
| [Facade](structural/facade.md) | Fasada | Jedno proste okienko do skomplikowanego zaplecza. |
| [Flyweight](structural/flyweight.md) | Pyłek | Oszczędza pamięć przez współdzielenie wspólnych, ciężkich danych. |
| [Proxy](structural/proxy.md) | Pełnomocnik | Zastępca, który kontroluje dostęp do oryginału. |

## Wzorce behawioralne

| Wzorzec | Po polsku | Jednym zdaniem |
|---|---|---|
| [Chain of Responsibility](behavioral/chain-of-responsibility.md) | Łańcuch zobowiązań | Żądanie wędruje po łańcuchu, aż ktoś je obsłuży. |
| [Command](behavioral/command.md) | Polecenie | Prośba zapisana jako obiekt, który można zakolejkować albo cofnąć. |
| [Interpreter](behavioral/interpreter.md) | Interpreter | Rozumie i wykonuje zapis małego języka: reguł, filtrów, formuł. |
| [Iterator](behavioral/iterator.md) | Iterator | Przechodzenie po elementach bez wiedzy o budowie kolekcji. |
| [Mediator](behavioral/mediator.md) | Mediator | Centralny koordynator zamiast rozmów „każdy z każdym”. |
| [Memento](behavioral/memento.md) | Pamiątka | Zapis stanu, do którego można wrócić („Cofnij”). |
| [Observer](behavioral/observer.md) | Obserwator | Subskrypcja: zainteresowani dostają powiadomienie o zmianie. |
| [State](behavioral/state.md) | Stan | Zachowanie zależy od stanu, a stany same pilnują przejść. |
| [Strategy](behavioral/strategy.md) | Strategia | Wymienne sposoby na zrobienie tej samej rzeczy. |
| [Template Method](behavioral/template-method.md) | Metoda szablonowa | Stały plan działania z wymiennymi krokami. |
| [Visitor](behavioral/visitor.md) | Odwiedzający | Nowe operacje na danych bez zmieniania samych danych. |

## Mam problem, którego wzorca użyć?

| Chcę… | Wzorzec |
|---|---|
| wybierać implementację na podstawie konfiguracji albo danych | [Factory Method](creational/factory-method.md), [Strategy](behavioral/strategy.md) |
| podmienić całe środowisko (produkcja / testy, AWS / GCP) | [Abstract Factory](creational/abstract-factory.md) |
| wygodnie tworzyć obiekty z wieloma opcjonalnymi polami | [Builder](creational/builder.md) |
| zrobić funkcję „Duplikuj” | [Prototype](creational/prototype.md) |
| mieć jedno połączenie z bazą albo jedną konfigurację | [Singleton](creational/singleton.md) |
| podłączyć zewnętrzne SDK albo stary kod | [Adapter](structural/adapter.md) |
| dodać logowanie, cache albo ponawianie bez zmiany kodu | [Decorator](structural/decorator.md), [Proxy](structural/proxy.md) |
| ukryć złożony proces za jedną metodą | [Facade](structural/facade.md) |
| pracować na drzewie: menu, foldery, struktura firmy | [Composite](structural/composite.md), [Iterator](behavioral/iterator.md) |
| zmniejszyć zużycie pamięci przy tysiącach podobnych obiektów | [Flyweight](structural/flyweight.md) |
| zrobić middleware albo wieloetapową akceptację | [Chain of Responsibility](behavioral/chain-of-responsibility.md) |
| dodać „Cofnij / Ponów” | [Command](behavioral/command.md), [Memento](behavioral/memento.md) |
| reagować na zdarzenia w wielu miejscach naraz | [Observer](behavioral/observer.md) |
| mieć wartości, które przeliczają się same (suma koszyka, VAT) | [Observer](behavioral/observer.md) (`computed`) |
| pozwolić użytkownikom wpisywać własne reguły, filtry albo formuły | [Interpreter](behavioral/interpreter.md) |
| uporządkować zależne od siebie pola formularza | [Mediator](behavioral/mediator.md) |
| obsłużyć statusy zamówienia, płatności czy dokumentu | [State](behavioral/state.md) |
| mieć wspólny przebieg procesu z różnymi krokami | [Template Method](behavioral/template-method.md) |
| dodawać nowe operacje na stałym zestawie typów danych | [Visitor](behavioral/visitor.md) |

## Często mylone wzorce

**Adapter, Decorator, Proxy i Facade** opakowują inne obiekty, ale w różnym celu:

- Adapter **zmienia** interfejs, żeby pasował (przejściówka do gniazdka).
- Decorator **zachowuje** interfejs i **dodaje** zachowanie (dodatki do kawy).
- Proxy **zachowuje** interfejs i **kontroluje dostęp** (karta płatnicza).
- Facade tworzy **nowy, prostszy** interfejs do całej grupy obiektów (konsultant
  w sklepie).

**Strategy, State i Template Method** pozwalają zmieniać zachowanie:

- Strategy: klient sam wybiera *cały* algorytm (taksówka czy autobus).
- State: obiekt sam zmienia zachowanie, gdy zmienia się jego stan (przycisk
  play/pauza).
- Template Method: stała kolejność kroków, wymienne pojedyncze kroki (plan budowy
  domu).

**Observer i Mediator** łączą nadawców z odbiorcami:

- Observer: odbiorcy subskrybują *konkretne źródło* (kanał na YouTube).
- Mediator: wszyscy rozmawiają przez *centralnego koordynatora* (wieża kontroli lotów).

**Command i Memento** umożliwiają cofanie zmian:

- Command pamięta, *jak odwrócić* operację (mała różnica, mało pamięci).
- Memento pamięta *cały poprzedni stan* (prostsze, ale zajmuje więcej pamięci).

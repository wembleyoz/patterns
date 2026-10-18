# Abstract Factory (Fabryka abstrakcyjna)

> Tworzy *rodziny* powiązanych obiektów bez wskazywania ich konkretnych klas.
> Gwarantuje, że produkty z różnych rodzin nigdy się nie wymieszają.

**Import:** `@wembleyoz/patterns/abstract-factory` · **Kategoria:** kreacyjne

## Po ludzku

Urządzasz salon w jednym stylu, np. skandynawskim. Sklep sprzedaje gotowe kolekcje: kanapa, stolik i fotel z jednej kolekcji zawsze do siebie pasują. Nie musisz pilnować, żeby nie postawić barokowego fotela obok minimalistycznej kanapy, bo wybierasz kolekcję, a nie pojedyncze meble. Fabryka abstrakcyjna to taka kolekcja. Program raz wybiera styl, a potem dostaje już tylko pasujące do siebie elementy.

## Problem

Aplikacja ma działać na Windowsie i macOS. Każdy system ma własny przycisk, pole
wyboru i okno. Jeśli kod tworzy je ręcznie, łatwo o przycisk z Windowsa obok
checkboxa z macOS. Każdy nowy system (np. Linux) oznacza poprawki w dziesiątkach
miejsc.

## Rozwiązanie

Opisujemy rodzinę produktów jako typ, np. `{ button: Button; checkbox: Checkbox }`.
Dla każdego wariantu (Windows, macOS) dostarczamy komplet fabryk. Klient dostaje
fabrykę wybranego wariantu i woła `create('button')`, nie wiedząc, którą klasę
dostanie. TypeScript pilnuje, żeby każdy wariant był kompletny.

## API

| Element | Opis |
|---|---|
| `FactoryProvider<V, F>` | Przechowuje wszystkie warianty rodziny `F`. `get(variant)` zwraca fabrykę, `variants()` listę wariantów. |
| `AbstractFactory<F>` | Fabryka jednego wariantu: `create(product)` zwraca produkt o dokładnym typie `F[product]`. |
| `defineFactory<F>(creators)` | Tworzy fabrykę jednej rodziny bez providera. |
| `ProductFactories<F>` | Typ kompletu kreatorów: `{ [produkt]: () => Produkt }`. |

## Przykład: wieloplatformowe GUI

```ts
import { FactoryProvider } from '@wembleyoz/patterns/abstract-factory';

interface Button {
  render(): string;
}
interface Checkbox {
  render(): string;
}

// Rodzina produktów: każdy wariant musi dostarczyć oba elementy.
type GuiKit = { button: Button; checkbox: Checkbox };
type Os = 'windows' | 'mac';

const gui = new FactoryProvider<Os, GuiKit>({
  windows: {
    button: () => ({ render: () => '[ OK ]' }),
    checkbox: () => ({ render: () => '[x] Zapamiętaj mnie' }),
  },
  mac: {
    button: () => ({ render: () => '( OK )' }),
    checkbox: () => ({ render: () => '(✓) Zapamiętaj mnie' }),
  },
});

// Kod aplikacji nie wie, na jakim systemie działa.
function renderLoginDialog(os: Os): string[] {
  const kit = gui.get(os);
  return [kit.create('checkbox').render(), kit.create('button').render()];
}

console.log(renderLoginDialog('mac')); // ['(✓) Zapamiętaj mnie', '( OK )']

// Niekompletny wariant nie przejdzie kompilacji:
new FactoryProvider<'linux', GuiKit>({
  // @ts-expect-error: wariantowi 'linux' brakuje produktu 'checkbox'
  linux: { button: () => ({ render: () => '< OK >' }) },
});
```

## Przykład: warstwa danych dla produkcji i testów

Repozytorium użytkowników i dziennik audytu muszą pochodzić z tego samego źródła.
Nie chcemy zapisywać użytkownika do Postgresa, a audytu do pamięci. Serwis dostaje
fabrykę i nie wie, z którym wariantem pracuje.

```ts
import { FactoryProvider, type AbstractFactory } from '@wembleyoz/patterns/abstract-factory';

// Klient bazy danych (np. z biblioteki pg). Tutaj interesuje nas tylko jego kształt.
declare const db: { query(sql: string, params?: unknown[]): Promise<{ rows: any[] }> };

interface User {
  id: string;
  name: string;
}
interface UserRepository {
  find(id: string): Promise<User | undefined>;
  save(user: User): Promise<void>;
}
interface AuditLog {
  record(event: string): Promise<void>;
}
type Persistence = { users: UserRepository; audit: AuditLog };

const memoryUsers = new Map<string, User>();
const memoryAudit: string[] = [];

const persistence = new FactoryProvider<'postgres' | 'memory', Persistence>({
  postgres: {
    users: () => ({
      async find(id) {
        const { rows } = await db.query('SELECT id, name FROM users WHERE id = $1', [id]);
        return rows[0];
      },
      async save(user) {
        await db.query('INSERT INTO users (id, name) VALUES ($1, $2)', [user.id, user.name]);
      },
    }),
    audit: () => ({
      async record(event) {
        await db.query('INSERT INTO audit_log (event) VALUES ($1)', [event]);
      },
    }),
  },
  memory: {
    users: () => ({
      find: async (id) => memoryUsers.get(id),
      save: async (user) => {
        memoryUsers.set(user.id, user);
      },
    }),
    audit: () => ({
      record: async (event) => {
        memoryAudit.push(event);
      },
    }),
  },
});

class RegistrationService {
  constructor(private readonly store: AbstractFactory<Persistence>) {}

  async register(user: User): Promise<void> {
    await this.store.create('users').save(user);
    await this.store.create('audit').record(`registered:${user.id}`);
  }
}

// Produkcja używa Postgresa, testy pamięci. Kod serwisu zostaje bez zmian.
const variant = process.env.NODE_ENV === 'test' ? 'memory' : 'postgres';
const service = new RegistrationService(persistence.get(variant));
await service.register({ id: 'u1', name: 'Ania' });
```

## Przypadki użycia

- **Motywy interfejsu:** komplet komponentów dla trybu jasnego, ciemnego i
  wysokiego kontrastu.
- **Dostawcy chmury:** rodzina `{ storage, queue, secrets }` w wariantach AWS, GCP
  i lokalnym (MinIO, Redis, plik `.env`).
- **Płatności w różnych krajach:** bramka płatności, generator faktur i kalkulator
  podatku zawsze z tego samego kraju.
- **Środowiska:** produkcja, staging i testy z kompletem spójnych zależności.
- **Dialekty baz danych:** generator zapytań, migracje i mapowanie typów dla
  PostgreSQL, MySQL lub SQLite.

## Kiedy nie stosować

Gdy produkt jest tylko jeden. Wtedy wystarczy [Factory Method](factory-method.md).
Nie warto też budować wariantów „na zapas”, bo każdy nowy *produkt* wymaga zmiany
we wszystkich wariantach.

## Powiązane wzorce

- [Factory Method](factory-method.md) to pojedyncza metoda tworząca. Abstract
  Factory to zbiór takich metod dla całej rodziny.
- [Builder](builder.md) skupia się na składaniu jednego złożonego obiektu krok po
  kroku.
- [Singleton](singleton.md): fabryka danego wariantu często jest tylko jedna na
  całą aplikację.

# Template Method (Metoda szablonowa)

> Szkielet algorytmu jest ustalony w jednym miejscu, a warianty nadpisują tylko
> wybrane kroki, bez zmiany ich kolejności.

**Import:** `@wembleyoz/patterns/template-method` · **Kategoria:** behawioralne

## Po ludzku

Budowa domu zawsze przebiega według tego samego planu: fundamenty, ściany, dach, instalacje, wykończenie. Każdy inwestor może wybrać inne okna czy inny dach, ale nikt nie postawi dachu przed ścianami. Metoda szablonowa to taki stały plan działania. Kolejność kroków jest ustalona raz, a poszczególne kroki można dopasować do potrzeb, np. pobierać dane z pliku albo z internetu.

## Problem

Aplikacja importuje dane z CSV, z API i z plików Excel. Każdy import ma te same
etapy: pobierz, sparsuj, zwaliduj, zapisz, wyślij raport. Różnią się tylko
pobieraniem i parsowaniem. Trzy niezależne implementacje powielają walidację i
zapis, a poprawka błędu w jednej nie trafia do pozostałych.

## Rozwiązanie

Wspólny szkielet z kolejnymi krokami definiujemy raz. Kroki wspólne mają
implementację, kroki zmienne są *abstrakcyjne* i każdy wariant musi je dostarczyć.
W TypeScripcie da się to zrobić klasą abstrakcyjną. `@wembleyoz/patterns` daje też wersję
bez dziedziczenia: nazwany zestaw kroków, w którym warianty podmieniają wybrane.

## API

| Element | Opis |
|---|---|
| `defineTemplate<Ctx>()(steps)` | Definiuje szablon. Kroki wykonują się w kolejności kluczy obiektu. Wywołanie jest dwuetapowe, żeby podać typ kontekstu, a nazwy kroków wywnioskować. |
| `abstractStep` | Znacznik kroku, który każdy wariant musi dostarczyć. Uruchomienie bez niego rzuca błąd. |
| `template.extend(overrides)` | Nowy szablon z podmienionymi krokami. Kolejność zostaje ta sama. Nieznana nazwa kroku to błąd. |
| `template.run(ctx)` / `runSync(ctx)` | Uruchomienie asynchroniczne (czeka na kroki `async`) albo synchroniczne. |
| `template.stepNames` | Lista kroków w kolejności wykonania. |

## Przykład: wersja klasyczna, czyli klasa abstrakcyjna

Najpierw czysty TypeScript, żeby zobaczyć ideę wzorca. Biblioteka nie jest tu
potrzebna.

```ts
abstract class ReportGenerator {
  // Metoda szablonowa: ustalona kolejność, której podklasy nie zmieniają.
  generate(data: Record<string, number>): string {
    const rows = this.sort(Object.entries(data));
    return [this.header(), ...rows.map(([k, v]) => this.row(k, v)), this.footer(rows.length)].join('\n');
  }

  protected abstract header(): string;
  protected abstract row(label: string, value: number): string;

  // Kroki z domyślną implementacją, czyli „haki” (hooks), które można nadpisać.
  protected sort(rows: [string, number][]): [string, number][] {
    return rows;
  }
  protected footer(count: number): string {
    return `Pozycji: ${count}`;
  }
}

class CsvReport extends ReportGenerator {
  protected header() {
    return 'kategoria;wartość';
  }
  protected row(label: string, value: number) {
    return `${label};${value}`;
  }
}

class MarkdownReport extends ReportGenerator {
  protected header() {
    return '| Kategoria | Wartość |\n|---|---|';
  }
  protected row(label: string, value: number) {
    return `| ${label} | ${value} |`;
  }
  protected override sort(rows: [string, number][]) {
    return [...rows].sort((a, b) => b[1] - a[1]);
  }
}

const sales = { książki: 120, gry: 340, muzyka: 90 };
console.log(new CsvReport().generate(sales));
console.log(new MarkdownReport().generate(sales));
```

## Przykład: import użytkowników z różnych źródeł

Wersja z `defineTemplate`: bez hierarchii klas, z krokami asynchronicznymi i
kontrolą, czy wszystkie kroki abstrakcyjne zostały dostarczone.

```ts
import { readFile } from 'node:fs/promises';
import { abstractStep, defineTemplate } from '@wembleyoz/patterns/template-method';

declare const db: { insertMany(table: string, rows: object[]): Promise<void> };

type ImportContext = {
  source: string;
  raw: string;
  rows: Record<string, string>[];
  errors: string[];
  saved: number;
};

const importUsers = defineTemplate<ImportContext>()({
  load: abstractStep, // różne dla każdego źródła
  parse: abstractStep, // różne dla każdego formatu
  validate: (ctx) => {
    ctx.rows = ctx.rows.filter((row, index) => {
      const valid = /^[^@\s]+@[^@\s]+$/.test(row.email ?? '');
      if (!valid) ctx.errors.push(`Wiersz ${index + 1}: niepoprawny e-mail „${row.email}”`);
      return valid;
    });
  },
  save: async (ctx) => {
    await db.insertMany('users', ctx.rows);
    ctx.saved = ctx.rows.length;
  },
  report: (ctx) => {
    console.log(`Import z ${ctx.source}: zapisano ${ctx.saved}, błędów ${ctx.errors.length}`);
  },
});

const csvImport = importUsers.extend({
  load: async (ctx) => {
    ctx.raw = await readFile(ctx.source, 'utf8');
  },
  parse: (ctx) => {
    const [header, ...lines] = ctx.raw.trim().split('\n');
    const columns = header.split(',');
    ctx.rows = lines.map((line) => Object.fromEntries(line.split(',').map((value, i) => [columns[i], value])));
  },
});

const apiImport = importUsers.extend({
  load: async (ctx) => {
    ctx.raw = await (await fetch(ctx.source)).text();
  },
  parse: (ctx) => {
    ctx.rows = JSON.parse(ctx.raw) as Record<string, string>[];
  },
});

const newContext = (source: string): ImportContext => ({ source, raw: '', rows: [], errors: [], saved: 0 });

await csvImport.run(newContext('./users.csv'));
await apiImport.run(newContext('https://crm.example.com/api/users'));

console.log(importUsers.stepNames); // ['load', 'parse', 'validate', 'save', 'report']

// Szablon z niedostarczonymi krokami abstrakcyjnymi nie daje się uruchomić:
await importUsers.run(newContext('x')).catch((error: Error) => console.log(error.message));
// 'Step "load" is abstract and must be provided via extend()'
```

## Przypadki użycia

- **Import i eksport danych (ETL):** wspólny szkielet, różne źródła i formaty.
- **Generowanie dokumentów:** raporty PDF, CSV i XLSX z tym samym zbieraniem danych.
- **Cykl życia w frameworkach:** `beforeEach` i `afterEach` w testach, metody cyklu
  życia komponentów, hooki w pipeline CI.
- **Obsługa żądań:** uwierzytelnij, zwaliduj, obsłuż, zserializuj odpowiedź.
- **Gry:** stała struktura tury (dobierz, zagraj, zakończ turę) z różną logiką
  graczy.

## Kiedy nie stosować

Gdy warianty różnią się *całym* algorytmem, a nie pojedynczymi krokami. Wtedy lepsza
jest [Strategy](strategy.md). Uważaj też na zbyt wiele kroków-haków, bo szablon
staje się trudny do zrozumienia. Pamiętaj, że kroki wykonują się w kolejności kluczy
obiektu, więc nie nadawaj im nazw liczbowych (JavaScript sortuje je przed
pozostałymi).

## Powiązane wzorce

- [Strategy](strategy.md) wymienia cały algorytm przez kompozycję. Template Method
  wymienia kroki w ustalonym szkielecie.
- [Factory Method](../creational/factory-method.md) to często jeden z kroków metody
  szablonowej.
- [Chain of Responsibility](chain-of-responsibility.md) to elastyczny łańcuch, w
  którym ogniwo może przerwać przetwarzanie. Template Method ma stałą kolejność i
  zawsze wykonuje wszystkie kroki.

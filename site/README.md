# Strona dokumentacji @wembleyoz/patterns

Statyczna strona z dokumentacją biblioteki, zbudowana na Next.js,
[Fumadocs](https://fumadocs.dev) i komponentach [shadcn/ui](https://ui.shadcn.com).

## Skąd bierze się treść

Jedynym źródłem treści jest folder `../docs`. Skrypt `scripts/sync-docs.mjs`
kopiuje go do `content/docs/` (ten folder jest w `.gitignore`) i dopisuje to,
czego potrzebuje strona:

- nagłówek frontmatter z tytułem i opisem (z nagłówka `#` i cytatu pod nim),
- dane wzorca do strony głównej (nazwa, polska nazwa, kategoria, opis jednym
  zdaniem), czytane z tabel w `docs/README.md`,
- pliki `meta.json`, które ustalają kolejność i polskie nazwy sekcji w menu.

Dokumentację edytujesz więc w `../docs`, nie tutaj. Nowy wzorzec musi mieć wiersz
w tabeli w `docs/README.md`, inaczej skrypt zgłosi błąd.

## Wymagania

Node.js 22.18 lub nowszy (wymóg Fumadocs). W folderze jest `.nvmrc`, więc
wystarczy `nvm use`.

## Polecenia

```bash
pnpm install
pnpm dev          # synchronizuje docs/, uruchamia serwer i śledzi zmiany w docs/
pnpm build        # statyczna strona w out/
pnpm start        # podgląd zbudowanej strony z out/
pnpm types:check  # sprawdzenie typów
```

## Wdrożenie

`pnpm build` tworzy w `out/` zwykłe pliki HTML, CSS i JS, więc stronę można
hostować za darmo:

- **Vercel:** nowy projekt z tego repozytorium, katalog główny `site`.
- **GitHub Pages, Netlify, Cloudflare Pages:** zbuduj i opublikuj folder `out/`.
  Ustaw zmienną `SITE_URL` na adres strony, żeby obrazki do udostępniania
  (Open Graph) miały poprawne linki.

## Struktura

| Ścieżka | Zawartość |
|---|---|
| `app/(home)/page.tsx` | Strona główna z listą wszystkich wzorców |
| `components/pattern-explorer.tsx` | Filtr kategorii, wyszukiwarka i karty wzorców |
| `components/ui/` | Komponenty shadcn/ui |
| `app/docs/` | Układ i strony dokumentacji |
| `lib/source.ts` | Źródło treści i schemat frontmattera |
| `lib/shared.ts` | Nazwa strony i dane repozytorium na GitHubie |
| `scripts/sync-docs.mjs` | Kopiowanie `../docs` do `content/docs` |

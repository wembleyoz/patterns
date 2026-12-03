'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

export type Category = 'creational' | 'structural' | 'behavioral';

export interface PatternSummary {
  name: string;
  polish: string;
  summary: string;
  category: Category;
  url: string;
}

export const categoryInfo: Record<Category, { label: string; badge: string }> = {
  creational: {
    label: 'Kreacyjne',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  },
  structural: {
    label: 'Strukturalne',
    badge: 'bg-sky-500/10 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300',
  },
  behavioral: {
    label: 'Behawioralne',
    badge: 'bg-violet-500/10 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300',
  },
};

/** Lowercase without Polish diacritics, so "lancuch" finds "Łańcuch". */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l');
}

/** Polish plural: 1 wzorzec, 2-4 wzorce, 5+ wzorców (but 12-14 wzorców). */
function patternsLabel(count: number): string {
  if (count === 1) return '1 wzorzec';
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  const few = lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${few ? 'wzorce' : 'wzorców'}`;
}

type Filter = Category | 'all';

export function PatternExplorer({ patterns }: { patterns: PatternSummary[] }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return patterns.filter((pattern) => {
      if (filter !== 'all' && pattern.category !== filter) return false;
      const haystack = normalize(`${pattern.name} ${pattern.polish} ${pattern.summary}`);
      return words.every((word) => haystack.includes(word));
    });
  }, [patterns, filter, query]);

  const count = (category: Filter) =>
    category === 'all' ? patterns.length : patterns.filter((p) => p.category === category).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <ToggleGroup
          aria-label="Kategoria wzorców"
          variant="outline"
          size="sm"
          spacing={0}
          value={[filter]}
          onValueChange={(value) => setFilter((value[0] as Filter | undefined) ?? 'all')}
          className="flex-wrap"
        >
          {(['all', 'creational', 'structural', 'behavioral'] as const).map((category) => (
            <ToggleGroupItem key={category} value={category} className="px-3">
              {category === 'all' ? 'Wszystkie' : categoryInfo[category].label}
              <span className="text-muted-foreground tabular-nums">{count(category)}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="relative md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Szukaj, np. cofanie, zdarzenia, drzewo"
            aria-label="Szukaj wzorca"
            className="pl-8"
          />
        </div>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {visible.length === patterns.length
          ? patternsLabel(patterns.length)
          : `Pokazano ${visible.length} z ${patterns.length}`}
      </p>

      {visible.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((pattern) => (
            <li key={pattern.url}>
              <Link
                href={pattern.url}
                className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card className="h-full transition-shadow group-hover:ring-foreground/25">
                  <CardHeader>
                    <Badge className={cn('mb-2', categoryInfo[pattern.category].badge)}>
                      {categoryInfo[pattern.category].label}
                    </Badge>
                    <CardTitle className="flex items-center justify-between gap-2 text-lg">
                      {pattern.name}
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </CardTitle>
                    {pattern.polish !== pattern.name && <CardDescription>{pattern.polish}</CardDescription>}
                  </CardHeader>
                  <CardContent className="text-muted-foreground">{pattern.summary}</CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          Brak wzorców pasujących do „{query}”.{' '}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-4"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            Wyczyść filtry
          </button>
        </div>
      )}
    </div>
  );
}

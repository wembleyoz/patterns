import Link from 'next/link';
import { ArrowRight, BookOpenText, FlaskConical, Puzzle } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PatternExplorer, type PatternSummary } from '@/components/pattern-explorer';
import { githubUrl } from '@/lib/shared';
import { cn } from '@/lib/utils';
import { source } from '@/lib/source';

const features = [
  {
    icon: BookOpenText,
    title: 'Wyjaśnione po ludzku',
    text: 'Każdy wzorzec zaczyna się od przykładu z życia, zrozumiałego bez znajomości programowania.',
  },
  {
    icon: Puzzle,
    title: 'Gotowe do użycia',
    text: 'Typowane klasy i funkcje do prawdziwego kodu: historia z cofaniem, maszyna stanów, emiter zdarzeń.',
  },
  {
    icon: FlaskConical,
    title: 'Sprawdzone przykłady',
    text: 'Każdy wzorzec ma testy, a kompilator sprawdza wszystkie przykłady z dokumentacji.',
  },
];

function getPatterns(): PatternSummary[] {
  return source
    .getPages()
    .flatMap(({ data, url }) =>
      data.name && data.polish && data.summary && data.category && data.order !== undefined
        ? [{ name: data.name, polish: data.polish, summary: data.summary, category: data.category, order: data.order, url }]
        : [],
    )
    .sort((a, b) => a.order - b.order)
    .map(({ order: _order, ...pattern }) => pattern);
}

export default function HomePage() {
  const patterns = getPatterns();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-16 sm:px-6 md:py-24">
      <section className="flex flex-col items-start gap-6">
        <p className="rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
          {patterns.length} wzorce Gang of Four · TypeScript · dokumentacja po polsku
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Wzorce projektowe jako gotowe klocki
        </h1>
        <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
          Reużywalne, w pełni typowane implementacje klasycznych wzorców projektowych. Każdy z
          problemem, rozwiązaniem, przykładami z prawdziwych projektów i opisem, kiedy go nie używać.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/docs" className={cn(buttonVariants({ size: 'lg', className: 'px-4' }))}>
            Zacznij od wprowadzenia
            <ArrowRight data-icon="inline-end" />
          </Link>
          <Link href="#wzorce" className={cn(buttonVariants({ size: 'lg', variant: 'outline', className: 'px-4' }))}>
            Przeglądaj wzorce
          </Link>
        </div>
        <pre className="mt-2 w-full max-w-md overflow-x-auto rounded-lg border bg-muted/50 px-4 py-3 font-mono text-sm">
          <code>pnpm add @wembleyoz/patterns</code>
        </pre>
      </section>

      <section id="wzorce" className="flex scroll-mt-20 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-semibold tracking-tight">Wszystkie wzorce</h2>
          <p className="text-muted-foreground">
            Filtruj po kategorii albo wpisz, czego potrzebujesz. Wyszukiwanie obejmuje nazwy i opisy.
          </p>
        </div>
        <PatternExplorer patterns={patterns} />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <Card key={title}>
            <CardHeader>
              <Icon className="mb-2 size-5 text-muted-foreground" />
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="text-muted-foreground">{text}</CardContent>
          </Card>
        ))}
      </section>

      <section>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Masz problem, ale nie wiesz, którego wzorca użyć?</CardTitle>
            <CardDescription className="text-base">
              Tabela „Chcę… → wzorzec” podpowie, od czego zacząć, a porównanie często mylonych wzorców
              wyjaśni różnice.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link href="/docs#mam-problem-którego-wzorca-użyć" className={cn(buttonVariants({ className: 'px-4' }))}>
              Którego wzorca użyć?
            </Link>
            <Link
              href={githubUrl}
              className={cn(buttonVariants({ variant: 'outline', className: 'px-4' }))}
              target="_blank"
              rel="noreferrer"
            >
              Kod na GitHubie
            </Link>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}

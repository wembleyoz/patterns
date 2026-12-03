// Copies the library documentation (../docs) into content/docs for Fumadocs.
//
// docs/ stays the single source of truth: it is readable on GitHub and its code
// examples are compiled by `pnpm check:docs` in the library. This script only
// adds what the site needs:
// - frontmatter (title and description come from the page's `#` heading and the
//   blockquote under it, which are then removed from the body),
// - pattern metadata for the home page (English and Polish name, category,
//   one-sentence summary and order, read from the tables in docs/README.md),
// - meta.json files that order the sidebar and name its sections in Polish.
//
// `node scripts/sync-docs.mjs --dev` syncs, starts `next dev` and keeps syncing
// while you edit docs/.
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(site, '..', 'docs');
const target = join(site, 'content', 'docs');

const categories = [
  { dir: 'creational', title: 'Wzorce kreacyjne', separator: 'Kreacyjne' },
  { dir: 'structural', title: 'Wzorce strukturalne', separator: 'Strukturalne' },
  { dir: 'behavioral', title: 'Wzorce behawioralne', separator: 'Behawioralne' },
];

const yaml = (data) =>
  `---\n${Object.entries(data)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n')}\n---\n\n`;

/** Rows of the pattern tables: | [Name](category/slug.md) | Polish name | Summary | */
function readPatternTable(readme) {
  const patterns = new Map();
  const row = /^\| \[([^\]]+)\]\((creational|structural|behavioral)\/([\w-]+)\.md\) \| ([^|]+?) \| ([^|]+?) \|$/gm;
  for (const [, name, category, slug, polish, summary] of readme.matchAll(row)) {
    patterns.set(`${category}/${slug}`, { name, polish, summary, category, order: patterns.size + 1 });
  }
  return patterns;
}

/** Splits a page into its `#` title, the blockquote under it and the rest. */
function splitPage(markdown, file) {
  const lines = markdown.split('\n');
  const heading = lines.findIndex((line) => line.startsWith('# '));
  if (heading === -1) throw new Error(`${file}: missing "# " heading`);
  const title = lines[heading].slice(2).trim();

  let index = heading + 1;
  while (lines[index]?.trim() === '') index++;
  const quote = [];
  while (lines[index]?.startsWith('>')) quote.push(lines[index++].replace(/^>\s?/, ''));

  // Fumadocs resolves `./x.md` and `../dir/x.md`, but not a bare `x.md`.
  const body = lines
    .slice(index)
    .join('\n')
    .replace(/^\s+/, '')
    .replace(/\]\((?!\.{1,2}\/|\/|[a-z]+:|#)([^)\s]+\.md(?:#[^)\s]*)?)\)/g, '](./$1)');
  return { title, description: quote.join(' ').trim(), body };
}

async function sync() {
  const readme = await readFile(join(docs, 'README.md'), 'utf8');
  const patterns = readPatternTable(readme);

  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });

  const intro = splitPage(readme, 'docs/README.md');
  await writeFile(
    join(target, 'index.md'),
    yaml({
      title: 'Wprowadzenie',
      description: 'Czym są wzorce projektowe, jak czytać tę dokumentację i którego wzorca użyć.',
      source: 'docs/README.md',
    }) + intro.body,
  );

  for (const category of categories) {
    const files = (await readdir(join(docs, category.dir))).filter((file) => file.endsWith('.md'));
    await mkdir(join(target, category.dir), { recursive: true });

    for (const file of files) {
      const slug = file.replace(/\.md$/, '');
      const meta = patterns.get(`${category.dir}/${slug}`);
      if (!meta) throw new Error(`docs/${category.dir}/${file} is missing from the tables in docs/README.md`);

      const page = splitPage(await readFile(join(docs, category.dir, file), 'utf8'), file);
      await writeFile(
        join(target, category.dir, file),
        yaml({ title: page.title, description: page.description, ...meta, source: `docs/${category.dir}/${file}` }) +
          page.body,
      );
    }

    const order = [...patterns.entries()]
      .filter(([, meta]) => meta.category === category.dir)
      .map(([key]) => key.split('/')[1]);
    const missing = order.filter((slug) => !files.includes(`${slug}.md`));
    if (missing.length) throw new Error(`docs/README.md lists pages that do not exist: ${missing.join(', ')}`);
    await writeFile(
      join(target, category.dir, 'meta.json'),
      JSON.stringify({ title: category.title, pages: order }, null, 2),
    );
  }

  await writeFile(
    join(target, 'meta.json'),
    JSON.stringify(
      {
        title: 'Dokumentacja',
        pages: ['index', ...categories.flatMap((c) => [`---${c.separator}---`, `...${c.dir}`])],
      },
      null,
      2,
    ),
  );
  return patterns.size;
}

const count = await sync();
console.log(`sync-docs: skopiowano docs/ do content/docs/ (wzorce: ${count})`);

if (process.argv.includes('--dev')) {
  let timer;
  const watcher = watch(docs, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      sync().then(
        () => console.log('sync-docs: zaktualizowano'),
        (error) => console.error(`sync-docs: ${error.message}`),
      );
    }, 100);
  });
  const next = spawn('next', ['dev'], { cwd: site, stdio: 'inherit', shell: true });
  next.on('exit', (code) => {
    watcher.close();
    process.exit(code ?? 0);
  });
}

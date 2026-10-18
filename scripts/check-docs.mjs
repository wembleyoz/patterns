// Sprawdza kompilatorem TypeScript każdy blok ```ts z katalogu docs/.
// Importy '@wembleyoz/patterns/...' są mapowane na pliki w src/, więc build nie jest potrzebny.
// Każdy blok jest osobnym modułem i musi się kompilować samodzielnie.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docsDir = join(root, 'docs');
const outDir = join(root, 'node_modules/.cache/docs-check');

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const paths = {};
for (const [subpath, target] of Object.entries(pkg.exports)) {
  if (!target.endsWith('.js')) continue;
  const specifier = subpath === '.' ? pkg.name : `${pkg.name}/${subpath.slice(2)}`;
  paths[specifier] = [join(root, target.replace(/^\.\/dist\//, 'src/').replace(/\.js$/, '.ts'))];
}

function* markdownFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(path);
    else if (entry.name.endsWith('.md')) yield path;
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const files = [];
for (const file of markdownFiles(docsDir)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== '```ts') continue;
    const start = i + 1;
    const body = [];
    while (++i < lines.length && lines[i].trim() !== '```') body.push(lines[i]);
    const name = `${relative(docsDir, file).replace(/[\\/]/g, '__').replace(/\.md$/, '')}__L${start + 1}.ts`;
    writeFileSync(join(outDir, name), `${body.join('\n')}\nexport {};\n`);
    files.push(name);
  }
}

writeFileSync(
  join(outDir, 'tsconfig.json'),
  JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        lib: ['ES2022'],
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        moduleDetection: 'force',
        strict: true,
        noImplicitOverride: true,
        isolatedModules: true,
        verbatimModuleSyntax: true,
        skipLibCheck: true,
        noEmit: true,
        types: ['node'],
        paths,
      },
      files,
    },
    null,
    2,
  ),
);

try {
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', join(outDir, 'tsconfig.json')], { stdio: 'inherit' });
  console.log(`docs: ${files.length} przykładów kompiluje się poprawnie`);
} catch {
  console.error('docs: błędy kompilacji w przykładach (nazwa pliku = ścieżka dokumentu + numer linii)');
  process.exit(1);
}

// Imports every subpath through the package's own name, exactly as a consumer
// would after `npm install`. Run after `npm run build`.
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
let failed = 0;
for (const subpath of Object.keys(pkg.exports)) {
  if (subpath.endsWith('.json')) continue;
  const specifier = subpath === '.' ? pkg.name : `${pkg.name}/${subpath.slice(2)}`;
  try {
    const mod = await import(specifier);
    console.log(`ok   ${specifier} (${Object.keys(mod).length} exports)`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${specifier}: ${error.message}`);
  }
}
process.exit(failed ? 1 : 0);

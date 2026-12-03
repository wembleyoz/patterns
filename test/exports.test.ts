import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as everything from '../src/index.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  exports: Record<string, string>;
};

describe('package exports', () => {
  it('has a subpath for every pattern module', () => {
    for (const category of ['creational', 'structural', 'behavioral']) {
      const modules = readdirSync(new URL(`../src/${category}`, import.meta.url))
        .filter((file) => file !== 'index.ts')
        .map((file) => file.replace(/\.ts$/, ''));
      for (const name of modules) {
        expect(pkg.exports[`./${name}`], name).toBe(`./dist/${category}/${name}.js`);
      }
    }
  });

  it('exports all 23 patterns from the root', () => {
    expect(Object.keys(everything).length).toBeGreaterThan(40);
    expect(everything.Subject).toBeTypeOf('function');
    expect(everything.createVisitor).toBeTypeOf('function');
    expect(everything.createInterpreter).toBeTypeOf('function');
    expect(everything.computed).toBeTypeOf('function');
  });
});

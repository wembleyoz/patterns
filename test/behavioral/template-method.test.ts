import { describe, expect, it } from 'vitest';
import { abstractStep, defineTemplate } from '../../src/behavioral/template-method.js';

type Mining = { file: string; raw?: string; rows?: string[][]; report?: string };

// skeleton: open → extract → parse → analyze; only extract/parse vary
const dataMiner = defineTemplate<Mining>()({
  open: (ctx) => {
    ctx.raw = `contents of ${ctx.file}`;
  },
  extract: abstractStep,
  parse: abstractStep,
  analyze: (ctx) => {
    ctx.report = `${ctx.rows!.length} rows`;
  },
});

describe('Template Method', () => {
  it('lets variants override individual steps', () => {
    const csv = dataMiner.extend({
      extract: (ctx) => {
        ctx.raw = 'a,b\nc,d';
      },
      parse: (ctx) => {
        ctx.rows = ctx.raw!.split('\n').map((line) => line.split(','));
      },
    });
    expect(csv.runSync({ file: 'x.csv' }).report).toBe('2 rows');
    expect(csv.stepNames).toEqual(['open', 'extract', 'parse', 'analyze']);
  });

  it('runs async steps', async () => {
    const pdf = dataMiner.extend({
      extract: async (ctx) => {
        ctx.raw = await Promise.resolve('page1|page2|page3');
      },
      parse: (ctx) => {
        ctx.rows = ctx.raw!.split('|').map((p) => [p]);
      },
    });
    expect((await pdf.run({ file: 'x.pdf' })).report).toBe('3 rows');
    expect(() => pdf.runSync({ file: 'x.pdf' })).toThrow(/is async/);
  });

  it('refuses to run with abstract steps or unknown overrides', () => {
    expect(() => dataMiner.runSync({ file: 'x' })).toThrow(/"extract" is abstract/);
    expect(() => dataMiner.extend({ nope: () => {} } as never)).toThrow(/Unknown step/);
  });
});

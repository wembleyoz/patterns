import { llms, loader } from 'fumadocs-core/source';
import { docsRoute } from './shared';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';

/** Extra frontmatter written by scripts/sync-docs.mjs for pattern pages. */
const patternPageSchema = pageSchema.extend({
  name: z.string().optional(),
  polish: z.string().optional(),
  summary: z.string().optional(),
  category: z.enum(['creational', 'structural', 'behavioral']).optional(),
  order: z.number().optional(),
  /** Path of the original file in the repository, e.g. `docs/behavioral/observer.md`. */
  source: z.string(),
});

const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: patternPageSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

// See https://fumadocs.dev/docs/headless/source-api for more info
export const source = loader({
  baseUrl: docsRoute,
  source: docs.toFumadocsSource(),
  plugins: [],
});

export const docsLlms = llms(source, {
  renderPage: async (page) => `# ${page.data.title} (${page.url})

${await page.data.getText('processed')}`,
  // link to the files under `/llms.mdx`
  renderUrl: (item) => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});

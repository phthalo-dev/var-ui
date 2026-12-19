import { describe, expect, test } from 'vite-plus/test';
import { DOCS_FRAMEWORKS, type DocsFramework } from '@var-ui/docs-components/framework';
import { demoIds, demoRoot, useBrowser, visit } from './browser';

/**
 * Every rendering of every demo (#368 E1, #367): it loads, React islands hydrate, nothing logs an
 * error or throws, no request fails, and the demo renders markup. (Some demos rightly paint
 * nothing at desktop width: a closed palette, `Hidden` above a breakpoint.)
 */
const browser = useBrowser();

/** Known bugs: run as `test.fails`, so they turn red once fixed (then delete the entry). */
const known: Partial<Record<`${DocsFramework}:${string}`, string>> = {
  // Relative format reads `Date.now()` while rendering, and the demo builds its date from it too,
  // so the server and the browser render different instants: a hydration mismatch.
  'react:timestamp.default': 'Timestamp is not hydration-safe',
};

for (const framework of DOCS_FRAMEWORKS) {
  describe(`${framework} demos`, () => {
    for (const id of demoIds[framework]) {
      const bug = known[`${framework}:${id}`];
      const run = bug ? test.fails : test;
      run.concurrent(bug ? `${id} (known bug: ${bug})` : id, async () => {
        const { page, problems } = await visit(browser(), id, framework);
        try {
          expect(problems).toEqual([]);
          expect(await demoRoot(page).innerHTML(), 'the demo renders markup').not.toBe('');
        } finally {
          await page.close();
        }
      });
    }
  });
}

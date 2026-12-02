import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * Every docs demo must mount in the `/demo` gallery without errors. Ids come from the folder
 * layout (`src/demos/<component>/<name>/snippets.ts`), the same source as the demo registry's
 * `import.meta.glob`, so a new demo folder gets a test with no list to update.
 */
const demosDir = new URL('../src/demos/', import.meta.url);
const DEMO_IDS = readdirSync(demosDir, { withFileTypes: true })
  .filter((component) => component.isDirectory())
  .flatMap((component) =>
    readdirSync(new URL(`${component.name}/`, demosDir), { withFileTypes: true })
      .filter((demo) => demo.isDirectory())
      .filter((demo) =>
        readdirSync(new URL(`${component.name}/${demo.name}/`, demosDir)).includes('snippets.ts'),
      )
      .map((demo) => `${component.name}.${demo.name}`),
  )
  .sort();

for (const id of DEMO_IDS) {
  test(`docs demo ${id} renders without errors`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(`pageerror: ${error}`));
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console.error: ${message.text()}`);
    });

    await page.goto(`/demo/${id}`);
    // The island mounted: the providers render content inside the gallery host.
    await expect(page.locator('[data-demo] > *')).not.toHaveCount(0);
    expect(problems, `${id} should render without console errors`).toEqual([]);
  });
}

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, inject } from 'vite-plus/test';
import type { DocsFramework } from '@var-ui/docs-components/framework';

/** The docs server the global setup started (or DOCS_E2E_BASE_URL). */
export const baseURL = (): string => inject('baseURL' as never) as string;

const demosDir = fileURLToPath(new URL('../src/demos', import.meta.url));
const renderingFile: Record<DocsFramework, string> = {
  react: 'react.tsx',
  astro: 'astro.astro',
  html: 'html.ts',
};

/** Demo ids that have a rendering in `framework`, from the `src/demos/<component>/<name>/` layout. */
export const demoIds = Object.fromEntries(
  Object.entries(renderingFile).map(([framework, file]) => [
    framework,
    readdirSync(demosDir, { withFileTypes: true })
      .filter((component) => component.isDirectory())
      .flatMap((component) =>
        readdirSync(join(demosDir, component.name))
          .filter((name) => existsSync(join(demosDir, component.name, name, file)))
          .map((name) => `${component.name}.${name}`),
      )
      .sort(),
  ]),
) as Record<DocsFramework, string[]>;

export const demoURL = (id: string, framework: DocsFramework, query = '') =>
  `${baseURL()}/demo/${id.replace('.', '/')}?framework=${framework}${query}`;

/** One Chromium for the file; call at the top of a spec. */
export function useBrowser(): () => Browser {
  let browser: Browser | undefined;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });
  return () => browser!;
}

export type Visit = { page: Page; problems: string[] };

/** The element the route renders the demo into. */
export const demoRoot = (page: Page) => page.locator('[data-demo]');

/**
 * Opens a demo and waits until it is ready: the document loaded, every React island hydrated
 * (Astro drops an island's `ssr` attribute once it has) and fonts loaded. Collects console errors,
 * uncaught exceptions and failed requests in `problems`.
 */
export async function visit(
  browser: Browser,
  id: string,
  framework: DocsFramework,
  query = '',
): Promise<Visit> {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console.error: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
  page.on('requestfailed', (request) => {
    problems.push(`request failed: ${request.url()} (${request.failure()?.errorText})`);
  });
  const response = await page.goto(demoURL(id, framework, query), { waitUntil: 'load' });
  if (!response?.ok()) problems.push(`HTTP ${response?.status()} for ${page.url()}`);
  await page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return { page, problems };
}

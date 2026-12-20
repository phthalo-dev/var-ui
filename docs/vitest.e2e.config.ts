import { defineConfig } from 'vite-plus';

/**
 * Docs e2e: real Chromium (Playwright) against a production build of the docs (`e2e/server.ts`),
 * one page per demo rendering. Not part of the docs unit project (`vite.config.ts` collects
 * `*.test.ts`; these are `e2e/*.e2e.ts`). `vp run @var-ui/docs-site#e2e`.
 */
export default defineConfig({
  test: {
    include: ['e2e/**/*.e2e.ts'],
    environment: 'node',
    globalSetup: ['e2e/server.ts'],
    testTimeout: 30_000,
    // Pages at once (`test.concurrent`), against one Chromium and one server.
    maxConcurrency: 8,
    // The global setup builds the site.
    hookTimeout: 180_000,
  },
});

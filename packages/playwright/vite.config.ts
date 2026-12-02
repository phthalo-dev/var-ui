import react from '@vitejs/plugin-react';
import typestyles from '@typestyles/vite';
import { defineConfig, type UserConfig } from 'vite-plus';
import { configDefaults } from 'vite-plus/test/config';
import { sourceConditions } from '../../source-conditions';

export default defineConfig({
  plugins: [
    ...react(),
    typestyles({ extract: { modules: ['fixture/typestyles-entry.ts'] }, compile: true }),
  ],
  // The fixture app (`vp dev` serves it for tests/) loads Var UI from source, via the packages'
  // `@var-ui/source` export condition. The packed entry (src/) never imports the design system.
  ...sourceConditions,
  test: {
    // `tests/*.spec.ts` run under Playwright (`vp run @var-ui/playwright#test`), not in the root
    // Vitest project glob.
    exclude: [...configDefaults.exclude, 'tests/**'],
    passWithNoTests: true,
  },
  pack: {
    entry: ['src/index.ts'],
    dts: true,
    format: ['esm'],
    sourcemap: true,
    unbundle: true,
    deps: {
      neverBundle: ['@playwright/test', 'playwright-core'],
    },
  },
} as UserConfig);

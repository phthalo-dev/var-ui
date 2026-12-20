import { defineConfig } from 'vite-plus';
import { sourceConditions } from '../../source-conditions';

export default defineConfig({
  // Workspace packages load from source, via their exports' `@var-ui/source` condition.
  ...sourceConditions,
  test: {
    // Vitest v4 compatibility: preserve mock call history.
    // https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
    clearMocks: false,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});

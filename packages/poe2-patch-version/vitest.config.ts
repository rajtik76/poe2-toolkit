import { defineConfig } from 'vitest/config';

// Self-contained config so vitest never walks up into the host app's vite.config.
export default defineConfig({
  root: __dirname,
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});

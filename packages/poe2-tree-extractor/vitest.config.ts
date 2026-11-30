import { defineConfig } from 'vitest/config';

// Self-contained config so vitest never walks up into the host app's vite.config (which pulls in Laravel-only plugins).
export default defineConfig({
  root: __dirname,
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 180_000,
    hookTimeout: 180_000,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/index.ts', 'src/cli.ts'],
      // Vitest 4+ counts every branch of a function no test runs (Vitest 3 counted the function as one). Without the
      // GGPK fixtures (as in CI) buildGraphics is barely run, so branches sit lower than before.
      thresholds: { statements: 25, branches: 75, functions: 55, lines: 25 },
    },
  },
});

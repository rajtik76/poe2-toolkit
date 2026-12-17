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
      // Measured without game data or network, as CI runs it.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});

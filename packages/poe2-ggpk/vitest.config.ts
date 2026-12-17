import { defineConfig } from 'vitest/config';

// Self-contained config so vitest never walks up into the host app's vite.config.
export default defineConfig({
  root: __dirname,
  test: {
    include: ['test/**/*.test.ts'],
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      // The library surface, minus type-only modules and the re-export barrel.
      include: ['src/**'],
      // exportTablesBin.ts only hands process.argv to the tested command, as each extractor's cli.ts does.
      exclude: ['src/index.ts', 'src/source.ts', 'src/image/types.ts', 'src/exportTablesBin.ts'],
      // Measured without game data or network, as CI runs it.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});

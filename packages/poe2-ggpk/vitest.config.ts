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
      // Vitest 4+ counts every branch of a function no test runs (Vitest 3 counted the function as one), so the BC7
      // decoder, exercised only by the GGPK integration tests, weighs on branches far more than before.
      thresholds: { statements: 84, branches: 79, functions: 93, lines: 84 },
    },
  },
});

import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const packageSource = (path: string): string => fileURLToPath(new URL(`../../packages/${path}`, import.meta.url));

// The toolkit packages resolve straight from their source, so a library change shows here at once, with no build or
// release in between. The longer specifier comes first: aliases match by prefix.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@poe2-toolkit/tree-core/ggg', replacement: packageSource('poe2-tree-core/src/ggg/normalize.ts') },
      { find: '@poe2-toolkit/tree-scene', replacement: packageSource('poe2-tree-scene/src/index.ts') },
      { find: '@poe2-toolkit/tree-core', replacement: packageSource('poe2-tree-core/src/index.ts') },
      { find: '@poe2-toolkit/tree-react', replacement: packageSource('poe2-tree-react/src/index.ts') },
      { find: '@poe2-toolkit/tooltip-core', replacement: packageSource('poe2-tooltip-core/src/index.ts') },
      { find: '@poe2-toolkit/tooltip-react', replacement: packageSource('poe2-tooltip-react/src/index.ts') },
      { find: '@poe2-toolkit/item-core', replacement: packageSource('poe2-item-core/src/index.ts') },
      { find: '@poe2-toolkit/paperdoll-scene', replacement: packageSource('poe2-paperdoll-scene/src/index.ts') },
      { find: '@poe2-toolkit/paperdoll-core', replacement: packageSource('poe2-paperdoll-core/src/index.ts') },
      { find: '@poe2-toolkit/paperdoll-react', replacement: packageSource('poe2-paperdoll-react/src/index.ts') },
      { find: '@poe2-toolkit/gem-core', replacement: packageSource('poe2-gem-core/src/index.ts') },
      { find: '@poe2-toolkit/skillpanel-scene', replacement: packageSource('poe2-skillpanel-scene/src/index.ts') },
      { find: '@poe2-toolkit/skillpanel-react', replacement: packageSource('poe2-skillpanel-react/src/index.ts') },
      // The gem sheet reads types from the gem extractor and only its browser-safe subpaths, and from ggpk only its own.
      { find: '@poe2-toolkit/gem-extractor/support-requirement', replacement: packageSource('poe2-gem-extractor/src/supportRequirement.ts') },
      { find: '@poe2-toolkit/gem-extractor/skill-types', replacement: packageSource('poe2-gem-extractor/src/skillTypes.ts') },
      { find: '@poe2-toolkit/ggpk/icon-file', replacement: packageSource('poe2-ggpk/src/iconFile/index.ts') },
    ],
  },
  test: {
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx'],
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // main.tsx only mounts <App> into the page.
      exclude: ['src/main.tsx'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});

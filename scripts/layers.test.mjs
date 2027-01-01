import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layerProblems } from './lib/layers.mjs';

test('layerProblems names what a package an app runs takes from the readers of the game files', () => {
  const problems = layerProblems([
    { name: '@poe2-toolkit/ggpk', dependencies: { 'pathofexile-dat': '^16.0.0', '@poe2-toolkit/patch-version': '^6.0.0' } },
    { name: '@poe2-toolkit/mod-extractor', dependencies: { '@poe2-toolkit/ggpk': '^6.0.0', '@poe2-toolkit/mod-core': '^6.0.0' } },
    { name: '@poe2-toolkit/mod-core', dependencies: { '@poe2-toolkit/stat-descriptions': '^6.0.0' } },
    { name: '@poe2-toolkit/item-core', dependencies: { '@poe2-toolkit/mod-extractor': '^6.0.0' }, devDependencies: { '@poe2-toolkit/ggpk': '^6.0.0' } },
    { name: '@poe2-toolkit/tree-react', peerDependencies: { '@poe2-toolkit/ggpk': '^6.0.0', react: '^19.0.0' } },
    { name: '@poe2-toolkit/tree-core' },
  ]);

  assert.deepEqual(problems, ['@poe2-toolkit/item-core depends on @poe2-toolkit/mod-extractor', '@poe2-toolkit/tree-react depends on @poe2-toolkit/ggpk']);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { versionProblems, withVersion } from './lib/versions.mjs';

const ggpk = { name: '@poe2-toolkit/ggpk', version: '2.0.0', dependencies: { 'pathofexile-dat': '^16.1.1' } };
const gems = {
  name: '@poe2-toolkit/gem-core',
  version: '0.1.0',
  devDependencies: { '@poe2-toolkit/ggpk': '^2.0.0', vitest: '^5.1.2' },
};

test('a new version moves the toolkit ranges and leaves the others', () => {
  assert.deepEqual(withVersion(gems, '5.0.0'), {
    name: '@poe2-toolkit/gem-core',
    version: '5.0.0',
    devDependencies: { '@poe2-toolkit/ggpk': '^5.0.0', vitest: '^5.1.2' },
  });
});

test('packages moved to one version have no problems', () => {
  assert.deepEqual(versionProblems([ggpk, gems].map(manifest => withVersion(manifest, '5.0.0'))), []);
});

test('another version and another range are both named', () => {
  assert.deepEqual(versionProblems([withVersion(ggpk, '5.0.0'), gems]), [
    '@poe2-toolkit/gem-core is 0.1.0, not 5.0.0',
    '@poe2-toolkit/gem-core needs @poe2-toolkit/ggpk ^2.0.0, not ^5.0.0',
  ]);
});

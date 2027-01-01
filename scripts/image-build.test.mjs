import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtPackages, imageBuildProblems, importedPackages, withoutBuildCaches } from './lib/image-build.mjs';

test('the packages are read in order, a script of the root followed', () => {
  const commands = 'RUN npm run build:tree && npm run build -w @poe2-toolkit/gem-core \\\n    && npm rebuild\nRUN npm run data -w @poe2-toolkit/explorer';

  assert.deepEqual(builtPackages(commands, { 'build:tree': 'npm run build -w @poe2-toolkit/ggpk && npm run build -w @poe2-toolkit/tree-core' }), ['ggpk', 'tree-core', 'gem-core']);
});

test('the imports are the toolkit\'s, types and subpaths too, not those a comment shows', () => {
  const source = `import { a } from '@poe2-toolkit/gem-core';
import type {
  B,
} from '@poe2-toolkit/mod-extractor/rolls';
export { c } from '@poe2-toolkit/gem-core';
import { readFileSync } from 'node:fs';
 * import { d } from '@poe2-toolkit/tree-react';`;

  assert.deepEqual(importedPackages(source), ['gem-core', 'mod-extractor']);
});

test('a package that is not built, or built too late, is named', () => {
  const imports = { ggpk: [], 'gem-core': ['ggpk'], 'tooltip-core': ['ggpk', 'gem-core', 'item-core'] };

  assert.deepEqual(imageBuildProblems(['ggpk', 'gem-core'], imports), []);
  assert.deepEqual(imageBuildProblems(['ggpk', 'tooltip-core', 'gem-core'], imports), [
    'tooltip-core imports gem-core, which is built after it',
    'tooltip-core imports item-core, which is not built',
  ]);
});

test('a build from nothing keeps no cache mount, and says when it does not find one', () => {
  const run = 'RUN --mount=type=cache,id=poe2,target=/repo/.ggpk-extract,sharing=locked \\\n    node setup.mjs';

  assert.equal(withoutBuildCaches(run), 'RUN --mount=type=tmpfs,target=/repo/.ggpk-extract \\\n    node setup.mjs');
  assert.throws(() => withoutBuildCaches('RUN node setup.mjs'), /cache mount/);
  assert.throws(() => withoutBuildCaches(`${run}\nRUN --mount=target=/x,type=cache node x.mjs`), /cache mount/);
});

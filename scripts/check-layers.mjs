#!/usr/bin/env node
// Fails when a package an app runs (a core, a scene, a React package) depends on an extractor or on ggpk: installing it
// would bring the reader of the game's files along. A rule both need belongs in a core package, which an extractor may use.
import { readdirSync, readFileSync } from 'node:fs';
import { layerProblems } from './lib/layers.mjs';
import { ROOT } from './lib/release-packages.mjs';

const manifests = readdirSync(new URL('packages/', ROOT), { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(({ name }) => JSON.parse(readFileSync(new URL(`packages/${name}/package.json`, ROOT), 'utf8')));
const problems = layerProblems(manifests);

if (problems.length > 0) {
  console.error(`Packages an app runs depend on ones that read the game's files:\n\n${problems.map(line => `  ${line}`).join('\n')}`);
  process.exit(1);
}

console.log(`None of the packages an app runs depends on an extractor or ggpk (${manifests.length} packages).`);

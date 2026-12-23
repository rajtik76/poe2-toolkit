#!/usr/bin/env node
// Fails when the packages do not all share one version, or need each other at another one.
import { readdirSync, readFileSync } from 'node:fs';
import { ROOT } from './lib/release-packages.mjs';
import { versionProblems } from './lib/versions.mjs';

const packagesUrl = new URL('packages/', ROOT);
const manifests = readdirSync(packagesUrl, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => JSON.parse(readFileSync(new URL(`${entry.name}/package.json`, packagesUrl), 'utf8')));
const problems = versionProblems(manifests);

if (problems.length > 0) {
  console.error(`The packages must share one version:\n\n${problems.map(line => `  ${line}`).join('\n')}`);
  console.error('\nRun node scripts/set-version.mjs <version>, then npm install.');
  process.exit(1);
}

console.log(`All ${manifests.length} packages are at ${manifests[0].version}.`);

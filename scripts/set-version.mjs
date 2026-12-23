#!/usr/bin/env node
// Moves every package to one version, with the ranges they need each other at: `node scripts/set-version.mjs 5.1.0`.
// Run `npm install` after it to bring package-lock.json along.
import { readFileSync, writeFileSync } from 'node:fs';
import { ORDER, ROOT } from './lib/release-packages.mjs';
import { withVersion } from './lib/versions.mjs';

const version = process.argv[2];

if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  throw new Error('Pass the new version: node scripts/set-version.mjs <major.minor.patch>');
}

for (const dir of ORDER) {
  const file = new URL(`packages/${dir}/package.json`, ROOT);

  writeFileSync(file, `${JSON.stringify(withVersion(JSON.parse(readFileSync(file, 'utf8')), version), null, 2)}\n`);
}

console.log(`${ORDER.length} packages set to ${version}. Now run npm install.`);

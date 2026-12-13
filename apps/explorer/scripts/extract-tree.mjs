#!/usr/bin/env node
// Writes the passive tree the explorer serves into public/data/tree/ (gitignored): the extractor's own output, as
// is, plus meta.json with the patch it came from. Nothing from the game is committed.
//
//   npm run data -w @poe2-toolkit/explorer
//
// It reuses the decoded GGPK tables and the bundle cache in .ggpk-extract/ (POE2_GGPK_EXTRACT overrides the path),
// so run "node scripts/golden-fixtures/setup.mjs" from the repo root first on a fresh machine, and "npm run build"
// for the extractor's CLI.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = fileURLToPath(new URL('../', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT_DIR = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const OUT_DIR = join(APP_DIR, 'public/data/tree');
const CLI = join(REPO_ROOT, 'node_modules/.bin/poe2-tree-extract');

const allowCacheReset = process.argv.includes('--allow-cache-reset');

function fail(message) {
  console.error(message);
  process.exit(1);
}

const configPath = join(EXTRACT_DIR, 'config.json');

if (!existsSync(configPath)) {
  fail(`No GGPK extract at ${EXTRACT_DIR}. Run "node scripts/golden-fixtures/setup.mjs" from the repo root first.`);
}

// The tables were decoded from this patch, so the bundles must come from the same one.
const { patch } = JSON.parse(readFileSync(configPath, 'utf8'));
const tablesDir = join(EXTRACT_DIR, 'tables/English');
const cacheDir = join(EXTRACT_DIR, '.cache');

// The bundle loader deletes the whole cache when it has no folder for the requested patch. Refuse rather than throw
// away hundreds of MB that would have to come back from the CDN; a build server with a fresh cache passes the flag.
const cached = existsSync(cacheDir) ? readdirSync(cacheDir) : [];

if (cached.length > 0 && !cached.includes(patch) && !allowCacheReset) {
  fail(
    `The bundle cache holds ${cached.join(', ')}, not ${patch}. Opening it would wipe it.\n` +
      'Re-run setup.mjs for the live patch, or pass --allow-cache-reset to download it again.',
  );
}

if (!existsSync(CLI)) {
  fail('poe2-tree-extract not found. Run "npm run build" from the repo root first.');
}

rmSync(OUT_DIR, { recursive: true, force: true });
execFileSync(
  'node',
  [CLI, '--patch', patch, '--tables', tablesDir, '--cache', cacheDir, '--out', OUT_DIR],
  { stdio: 'inherit' },
);
writeFileSync(join(OUT_DIR, 'meta.json'), `${JSON.stringify({ patch }, null, 2)}\n`);

console.log(`\nTree for patch ${patch} written to ${OUT_DIR}`);

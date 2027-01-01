#!/usr/bin/env node
// Fails when the extractors cannot read the live patch from nothing, as the deploy and a new user do: the game's files
// are fetched afresh into a temporary folder and decoded with the table schema ggpk ships.
//
// Then the same tables are decoded with dat-schema's latest build, the one the next `npm run schema:update` takes over. It
// reaches nobody before that, so a failure there is a warning; with --latest, as the daily workflow runs it, it fails.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const extract = mkdtempSync(join(tmpdir(), 'poe2-check-extract-'));
const setup = fileURLToPath(new URL('golden-fixtures/setup.mjs', import.meta.url));
const decodes = (...args) =>
  spawnSync(process.execPath, [setup, ...args], { stdio: 'inherit', env: { ...process.env, POE2_GGPK_EXTRACT: extract } }).status === 0;

try {
  console.log('▶ The live patch with the schema ggpk ships');

  if (!decodes()) {
    console.error('\nThe extractors do not read the live patch with the schema ggpk ships.');
    process.exitCode = 1;
  }

  console.log("\n▶ The live patch with dat-schema's latest build");

  if (!decodes('--refresh-schema')) {
    console.error("\nWARNING: the extractors do not read the live patch with dat-schema's latest build: see to it before `npm run schema:update`.");
    process.exitCode ||= process.argv.includes('--latest') ? 1 : 0;
  }
} finally {
  rmSync(extract, { recursive: true, force: true });
}

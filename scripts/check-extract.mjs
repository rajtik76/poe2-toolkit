#!/usr/bin/env node
// Fails when the extractors cannot read the live patch from nothing, as the deploy and a new user do: the latest table
// schema and the game's files are fetched afresh into a temporary folder. The extract a working copy keeps holds the
// schema its patch was first decoded with, so a column dat-schema has renamed since breaks there only later.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const extract = mkdtempSync(join(tmpdir(), 'poe2-check-extract-'));

try {
  const setup = fileURLToPath(new URL('golden-fixtures/setup.mjs', import.meta.url));
  const { status } = spawnSync(process.execPath, [setup], { stdio: 'inherit', env: { ...process.env, POE2_GGPK_EXTRACT: extract } });

  process.exitCode = status ?? 1;
} finally {
  rmSync(extract, { recursive: true, force: true });
}

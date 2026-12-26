#!/usr/bin/env node
// Builds a SQLite database of every table a patch has, for research into GGG's data (the poe2-data skill reads it):
//
//   node scripts/data-db/build.mjs            # the extract's patch (.ggpk-extract/config.json)
//   node scripts/data-db/build.mjs --force    # build it again, though it is of this patch and schema
//   node scripts/data-db/build.mjs --patch 1.0.0.5.3
//
// Run "node scripts/golden-fixtures/setup.mjs" first (or with --db, which runs this after it): it keeps the patch's
// bundle index and table schema in .ggpk-extract/.cache. The tables are decoded into .ggpk-extract/db/<patch>/tables
// (about 1100, 190 MB of JSON, some minutes the first time; ggpk decodes only what is missing after), the database is
// .ggpk-extract/db/<patch>/poe2.db (about 800 MB). A database of the same patch, schema and layout is kept as it is,
// unless --force.
// Nothing here is committed: .ggpk-extract/ is gitignored.

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { indexPaths } from './bundlePaths.mjs';
import { buildDatabase, isCurrent, readMeta, tablesInPatch } from './database.mjs';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** The extract the scripts read (POE2_GGPK_EXTRACT overrides it), and the patch it was decoded from. */
export function defaultExtract() {
  const extract = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
  const config = join(extract, 'config.json');

  return { extract, patch: existsSync(config) ? JSON.parse(readFileSync(config, 'utf8')).patch : undefined };
}

/** Where the extract's bundle cache, and a patch's decoded tables and database are: one folder per patch, so two compare. */
export function dataDbPaths(extract, patch) {
  const db = join(extract, 'db', patch);

  return { cacheDir: join(extract, '.cache'), patchCache: join(extract, '.cache', patch), tablesDir: join(db, 'tables'), dbPath: join(db, 'poe2.db') };
}

/** Builds the database of the patch, or keeps the one there if it is of this patch, schema and layout (`force` builds it anyway). */
export async function buildDataDb({ extract, patch, force = false, log = console.log }) {
  const { cacheDir, patchCache, tablesDir, dbPath } = dataDbPaths(extract, patch);
  const schemaPath = join(patchCache, 'schema.json');
  const indexPath = join(patchCache, '_.index.bin');

  if (!existsSync(schemaPath) || !existsSync(indexPath)) {
    throw new Error(`no bundle index or schema of patch ${patch} in ${cacheDir}: run "node scripts/golden-fixtures/setup.mjs --patch ${patch}" first`);
  }

  const kept = JSON.parse(readFileSync(schemaPath, 'utf8'));

  if (!force && isCurrent(readMeta(dbPath), { patch, schemaCreatedAt: kept.createdAt })) {
    log(`✓ ${dbPath} is of patch ${patch} already (--force builds it again)`);

    return { dbPath, built: false };
  }

  const paths = indexPaths(readFileSync(indexPath));
  // Imported here, not on top: they need ggpk's dist/, and a current database is kept without them.
  const { createCdnSource, exportTables } = await import('@poe2-toolkit/ggpk');
  const { decodableTables, exportSchema } = await import('./decodable.mjs');

  mkdirSync(tablesDir, { recursive: true });

  const source = await createCdnSource({ patch, tablesDir, cacheDir });
  // What the export decodes with: the one kept, or the latest in place of one too old. The tables are sorted by the same.
  const schema = await exportSchema(patchCache);
  const { readable: tables, skipped } = await decodableTables(tablesInPatch(schema, paths), schema, (path) => source.file(path));

  for (const { name, reason } of skipped) {
    log(`! ${name} left out, its schema does not read it: ${reason}`);
  }

  log(`Decoding ${tables.length} tables into ${tablesDir} (only those missing)...`);
  const { schemaCreatedAt } = await exportTables({ patch, tables, tablesDir, cacheDir });

  log(`Building ${dbPath}...`);
  buildDatabase({ dbPath, tablesDir, schema, tables, skipped, paths, meta: { patch, schemaCreatedAt, builtAt: new Date().toISOString() }, log: (line) => log(`  ${line}`) });
  log(`✓ ${dbPath}`);

  return { dbPath, built: true };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const { extract, patch: extracted } = defaultExtract();
  const at = args.indexOf('--patch');
  const patch = at >= 0 ? args[at + 1] : extracted;

  if (patch === undefined) {
    throw new Error(`no extract at ${extract}: run "node scripts/golden-fixtures/setup.mjs" first, or give --patch`);
  }

  await buildDataDb({ extract, patch, force: args.includes('--force') });
}

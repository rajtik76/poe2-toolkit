/** The `poe2-export-tables` command: decodes the tables extractor packages read, for their CLIs' `--tables`. */

import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { exportTables } from '../exportTables.js';
import { pruneCache } from '../pruneCache.js';
import { mergeTableRequests } from '../tablesRecord.js';
import type { TableRequest } from '../tablesRecord.js';
import { requiredFlags, resolveReported } from './index.js';

export const EXPORT_TABLES_USAGE =
  'poe2-export-tables --patch <version|latest> --tables-from <package,...> --tables <dir> --cache <dir> [--refresh-schema] [--redecode] [--prune-cache]';

/** Fetch the latest table schema again in place of the one the patch keeps. */
const REFRESH_SCHEMA = '--refresh-schema';

/** Decode every table of the folder again, as after a change to the decoder. */
const REDECODE = '--redecode';

/** Remove the cache of every other patch once the tables are decoded. */
const PRUNE_CACHE = '--prune-cache';

/** The flags that take no value. */
const SWITCHES = [REFRESH_SCHEMA, REDECODE, PRUNE_CACHE];

interface ExtractorTables {
  GGPK_COLUMNS?: readonly TableRequest[];
  GGPK_TABLES?: readonly string[];
}

/**
 * The tables a package reads: its `GGPK_COLUMNS`, the columns it reads per table, or from a release before those only
 * its `GGPK_TABLES`, every column of each. The package is looked up from `cwd`, as the caller's own code would find it,
 * not from this package's place in `node_modules`.
 */
async function tablesOf(pkg: string, cwd: string): Promise<readonly (string | TableRequest)[]> {
  const path = createRequire(join(cwd, 'package.json')).resolve(pkg);
  const { GGPK_COLUMNS, GGPK_TABLES } = (await import(pathToFileURL(path).href)) as ExtractorTables;
  const tables = GGPK_COLUMNS ?? GGPK_TABLES;

  if (!Array.isArray(tables)) {
    throw new Error(`${pkg} exports neither GGPK_COLUMNS nor GGPK_TABLES`);
  }

  return tables;
}

/** Runs the command on `argv` (the arguments after the command name) and returns the line it reports. */
export async function exportTablesCli(argv: string[], cwd: string = process.cwd()): Promise<string> {
  const refreshSchema = argv.includes(REFRESH_SCHEMA);
  const redecode = argv.includes(REDECODE);
  // Taken out before the flags are read in pairs, where a flag without a value would shift every one after it.
  const required = requiredFlags(argv.filter((arg) => !SWITCHES.includes(arg)), EXPORT_TABLES_USAGE);
  const packages = required('tables-from').split(',').filter(Boolean);
  const tablesDir = required('tables');
  const cacheDir = required('cache');
  const patch = await resolveReported(required('patch'), (live) => `the tables are decoded from ${live}`);
  const requested: (string | TableRequest)[] = [];

  for (const pkg of packages) {
    requested.push(...(await tablesOf(pkg, cwd)));
  }

  // Merged here only to count the tables: the export gets every request as it came, so the columns a package names for a
  // table another reads whole are still checked.
  const tables = mergeTableRequests(requested);

  const { schemaCreatedAt, decoded, removed } = await exportTables({ patch, tables: requested, tablesDir, cacheDir, refreshSchema, redecode });
  const schemaDate = new Date(schemaCreatedAt * 1000).toISOString();
  // Under a new schema the export decodes the folder's other tables too, so `decoded` may hold more than was asked for.
  const held = tables.filter(({ name }) => !decoded.includes(name)).length;
  const lines = [
    `patch ${patch}: ${decoded.length} tables decoded into ${tablesDir}, ${held} of the ${tables.length} asked for already there (table schema of ${schemaDate})`,
  ];

  if (removed.length > 0) {
    lines.push(`removed ${removed.length} tables no longer held`);
  }

  if (argv.includes(PRUNE_CACHE)) {
    const pruned = await pruneCache({ cacheDir, keep: [patch] });

    lines.push(pruned.length > 0 ? `removed the cache of patch ${pruned.join(', ')}` : 'no cache of another patch to remove');
  }

  return `${lines.join('\n')}\n`;
}

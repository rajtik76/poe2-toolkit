/** The `poe2-export-tables` command: decodes the tables extractor packages read, for their CLIs' `--tables`. */

import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { exportTables, mergeTableRequests } from '../exportTables.js';
import type { TableRequest } from '../exportTables.js';
import { requiredFlags, resolveReported } from './index.js';

export const EXPORT_TABLES_USAGE =
  'poe2-export-tables --patch <version|latest> --tables-from <package,...> --tables <dir> --cache <dir>';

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
  const required = requiredFlags(argv, EXPORT_TABLES_USAGE);
  const packages = required('tables-from').split(',').filter(Boolean);
  const tablesDir = required('tables');
  const cacheDir = required('cache');
  const patch = await resolveReported(required('patch'), (live) => `the tables are decoded from ${live}`);
  const requested: (string | TableRequest)[] = [];

  for (const pkg of packages) {
    requested.push(...(await tablesOf(pkg, cwd)));
  }

  const tables = mergeTableRequests(requested);

  await exportTables({ patch, tables, tablesDir, cacheDir });

  return `${tables.length} tables of patch ${patch} written to ${tablesDir}\n`;
}

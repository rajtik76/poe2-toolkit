/**
 * Decodes game tables into the `<Name>.json` files {@link createCdnSource} serves from `tablesDir`. It reads the same
 * bundle cache through the same loader, so the tables and the files an extractor asks for come from one patch.
 */

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomic } from './atomicWrite.js';
import { openBundles, patchCacheDir } from './cdnSource.js';
import { patchSchema, tableColumns } from './datSchema.js';
import type { PatchSchema } from './datSchema.js';
import { readDatRows } from './datTable.js';
import type { TableRow } from './source.js';

/** One table, with `columns` to decode only those. */
export interface TableRequest {
  name: string;
  columns?: readonly string[];
}

export interface ExportTablesOptions {
  patch: string;
  /**
   * The tables to decode, e.g. an extractor's `GGPK_COLUMNS`. A name alone decodes every column the schema names and
   * this reader knows the type of. A table asked for more than once is decoded once, with the columns of every request.
   */
  tables: readonly (string | TableRequest)[];
  /** Where the `<Name>.json` files go: the `tablesDir` to give {@link createCdnSource}. Created when missing. */
  tablesDir: string;
  /** The bundle cache. The table schema a patch is first decoded with is kept there too, as `<cacheDir>/<patch>/schema.json`. */
  cacheDir: string;
  cdnHost?: string;
  /** Fetch the latest table schema again and keep it in place of the patch's, for when dat-schema fixes one of its columns. */
  refreshSchema?: boolean;
}

export interface ExportTablesResult {
  /** When dat-schema built the schema the tables were decoded with, in seconds since 1970, as the schema file has it. */
  schemaCreatedAt: number;
}

/** The English tables: the ones every extractor reads. */
const TABLES_PATH = 'Data/Balance';

/**
 * One request per table, in the order the tables first come: the columns of every request for a table together, or
 * every column when one of them names the table alone. For the lists of several extractors, which share tables.
 */
export function mergeTableRequests(requests: readonly (string | TableRequest)[]): TableRequest[] {
  const merged = new Map<string, Set<string> | null>();

  for (const request of requests) {
    const { name, columns } = typeof request === 'string' ? { name: request, columns: undefined } : request;
    const known = merged.get(name);

    if (!columns || known === null) {
      merged.set(name, null);
    } else {
      merged.set(name, new Set([...(known ?? []), ...columns]));
    }
  }

  return [...merged].map(([name, columns]) => (columns ? { name, columns: [...columns] } : { name }));
}

/** What to do when a table does not decode with the schema a patch keeps: it may predate a fix in dat-schema. */
function refreshHint({ schema, path }: PatchSchema): string {
  const built = new Date(schema.createdAt * 1000).toISOString();

  return `the table schema kept for this patch (${path}) is dat-schema's build of ${built}: decode with refreshSchema (--refresh-schema) to use the latest`;
}

/** {@link readDatRows} with the schema's columns of the table, its error naming the table and, for a kept schema, the refresh. */
function decode(name: string, bytes: Uint8Array, schema: PatchSchema, only: readonly string[] | undefined): TableRow[] {
  try {
    return readDatRows(bytes, tableColumns(schema.schema, name), only);
  } catch (error) {
    const hint = schema.kept ? `\n${refreshHint(schema)}` : '';

    throw new Error(`table "${name}": ${(error as Error).message}${hint}`, { cause: error });
  }
}

/**
 * Writes each table as `<tablesDir>/<Name>.json`: an array of rows, each with its `_index` and its columns. The schema
 * comes from the patch's cache, fetched only the first time (or with `refreshSchema`); one fetched is kept there only once
 * every table has decoded with it.
 *
 * @throws If the patch has no such table, the schema has no such table or column, or the schema does not fit the table.
 */
export async function exportTables(options: ExportTablesOptions): Promise<ExportTablesResult> {
  const { patch, tables, tablesDir, cacheDir, refreshSchema = false } = options;
  // Before the bundle index: a schema that cannot be had fails the export at once, not after a download.
  const schema = await patchSchema(patchCacheDir(cacheDir, patch), refreshSchema);
  const bundles = await openBundles(options);

  await mkdir(tablesDir, { recursive: true });

  for (const { name, columns } of mergeTableRequests(tables)) {
    const bytes = await bundles.tryGetFileContents(`${TABLES_PATH}/${name}.datc64`);

    if (!bytes) {
      throw new Error(`patch ${patch} has no table "${name}"`);
    }

    const rows = decode(name, bytes, schema, columns);

    await writeFileAtomic(join(tablesDir, `${name}.json`), JSON.stringify(rows));
  }

  await schema.keep();

  return { schemaCreatedAt: schema.schema.createdAt };
}

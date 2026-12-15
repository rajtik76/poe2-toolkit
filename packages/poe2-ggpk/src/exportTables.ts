/**
 * Decodes game tables into the `<Name>.json` files {@link createCdnSource} serves from `tablesDir`. It reads the same
 * bundle cache through the same loader, so the tables and the files an extractor asks for come from one patch.
 */

import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomic } from './atomicWrite.js';
import { openBundles } from './cdnSource.js';
import { loadSchema, tableColumns } from './datSchema.js';
import { readDatRows } from './datTable.js';
import type { DatColumn } from './datTable.js';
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
  cacheDir: string;
  cdnHost?: string;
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

/** {@link readDatRows}, its error naming the table. */
function decode(name: string, bytes: Uint8Array, columns: readonly DatColumn[], only: readonly string[] | undefined): TableRow[] {
  try {
    return readDatRows(bytes, columns, only);
  } catch (error) {
    throw new Error(`table "${name}": ${(error as Error).message}`, { cause: error });
  }
}

/**
 * Writes each table as `<tablesDir>/<Name>.json`: an array of rows, each with its `_index` and its columns.
 *
 * @throws If the patch has no such table, the schema has no such table or column, or the schema does not fit the table.
 */
export async function exportTables(options: ExportTablesOptions): Promise<void> {
  const { patch, tables, tablesDir } = options;
  const schema = await loadSchema();
  const bundles = await openBundles(options);

  await mkdir(tablesDir, { recursive: true });

  for (const { name, columns } of mergeTableRequests(tables)) {
    const bytes = await bundles.tryGetFileContents(`${TABLES_PATH}/${name}.datc64`);

    if (!bytes) {
      throw new Error(`patch ${patch} has no table "${name}"`);
    }

    const rows = decode(name, bytes, tableColumns(schema, name), columns);

    await writeFileAtomic(join(tablesDir, `${name}.json`), JSON.stringify(rows));
  }
}

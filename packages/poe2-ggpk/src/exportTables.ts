/**
 * Decodes game tables into the `<Name>.json` files {@link createCdnSource} serves from `tablesDir`. It reads the same
 * bundle cache through the same loader, so the tables and the files an extractor asks for come from one patch.
 */

import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { writeFileAtomic } from './atomicWrite.js';
import { openBundles, patchCacheDir } from './cdnSource.js';
import { patchSchema, tableColumns } from './datSchema.js';
import type { PatchSchema } from './datSchema.js';
import { placedColumnNames, readDatRows, wholeTableColumns } from './datTable.js';
import { packageVersion } from './packageVersion.js';
import type { TableRow } from './source.js';
import { RECORD_FILE, holdsAll, mergeTableRequests, planExport, readTablesRecord } from './tablesRecord.js';
import type { RecordedTable, TableRequest } from './tablesRecord.js';

export interface ExportTablesOptions {
  patch: string;
  /**
   * The tables to decode, e.g. an extractor's `GGPK_COLUMNS`. A name alone decodes every column the schema names and
   * this reader knows the type of. A table asked for more than once is decoded once, with the columns of every request.
   */
  tables: readonly (string | TableRequest)[];
  /**
   * Where the `<Name>.json` files go: the `tablesDir` to give {@link createCdnSource}. Created when missing. What it holds
   * is recorded beside them, as `_export.json`, so a later export decodes only what is missing.
   */
  tablesDir: string;
  /** The bundle cache. The table schema a patch is decoded with is kept there too, as `<cacheDir>/<patch>/schema.json`. */
  cacheDir: string;
  cdnHost?: string;
  /** As for {@link createCdnSource}: how long a download may go without data. Default 30 000 ms. */
  fetchTimeoutMs?: number;
  /**
   * Decode with dat-schema's latest build in place of the one this package ships, for a patch that changed a table since.
   * The patch keeps it until a version of this package ships a newer one.
   */
  refreshSchema?: boolean;
  /** Decode every table the folder holds again, with what is asked for: after a change to the decoder in a working copy. */
  redecode?: boolean;
}

export interface ExportTablesResult {
  /** When dat-schema built the schema the tables were decoded with, in seconds since 1970, as the schema file has it. */
  schemaCreatedAt: number;
  /** The tables this export decoded; any other asked for the folder already held. */
  decoded: string[];
  /** The tables whose files this export removed, decoded with another patch, schema or version of this package. */
  removed: string[];
}

/** The English tables: the ones every extractor reads. */
const TABLES_PATH = 'Data/Balance';

/** Where the tables are decoded before they move in: inside the folder, on its disk, and cleared at every start. */
const STAGING_DIR = '.export-staging';

/** What to do when a table does not decode with a schema that is not the latest: dat-schema may have followed the patch since. */
function refreshHint({ schema }: PatchSchema): string {
  const built = new Date(schema.createdAt * 1000).toISOString();

  return `the table schema is dat-schema's build of ${built}: decode with refreshSchema (--refresh-schema) to use the latest`;
}

/**
 * {@link readDatRows} with the schema's columns of the table, its error naming the table and, unless the schema is the
 * latest, the refresh. A table read whole is checked for the columns some request named too (`named`): the reader checks only
 * columns it is given, so one the schema lacks would otherwise go missing from the file without a word.
 */
function decode(name: string, bytes: Uint8Array, schema: PatchSchema, only: readonly string[] | undefined, named: readonly string[]): TableRow[] {
  try {
    const columns = tableColumns(schema.schema, name);

    if (!only && named.length > 0) {
      readDatRows(bytes, columns, named);
    }

    return readDatRows(bytes, columns, only);
  } catch (error) {
    const hint = schema.latest ? '' : `\n${refreshHint(schema)}`;

    throw new Error(`table "${name}": ${(error as Error).message}${hint}`, { cause: error });
  }
}

/**
 * The columns of a table the reader can give by name under the schema, or null when it has no such table. A column the
 * schema names past one of a width the reader does not know is left out: asked for, it would fail the export.
 */
function knownColumns({ schema }: PatchSchema, name: string): string[] | null {
  try {
    return placedColumnNames(tableColumns(schema, name));
  } catch {
    return null;
  }
}

/** Decodes `tables` into `dir`, one `<Name>.json` each, and returns them as the record names them. */
async function decodeInto(
  dir: string,
  tables: readonly TableRequest[],
  schema: PatchSchema,
  options: ExportTablesOptions,
  named: ReadonlyMap<string, readonly string[]>,
): Promise<RecordedTable[]> {
  const bundles = await openBundles(options);
  const decoded: RecordedTable[] = [];

  for (const { name, columns } of tables) {
    const bytes = await bundles.tryGetFileContents(`${TABLES_PATH}/${name}.datc64`);

    if (!bytes) {
      throw new Error(`patch ${options.patch} has no table "${name}"`);
    }

    await writeFile(join(dir, `${name}.json`), JSON.stringify(decode(name, bytes, schema, columns, named.get(name) ?? [])));
    // Decoded, so the schema has the table: a table read whole records the columns the reader gave.
    decoded.push(columns ? { name, columns: [...columns] } : { name, columns: wholeTableColumns(tableColumns(schema.schema, name)), whole: true });
  }

  return decoded;
}

/**
 * Writes each table as `<tablesDir>/<Name>.json`: an array of rows, each with its `_index` and its columns, and records
 * what the folder holds beside them. A folder that holds every table asked for is left alone, with no schema loaded and
 * no bundle opened. Otherwise the folder is added to under its record's patch, schema and version of this package, decoded
 * again whole under another schema or version (or with `redecode`), and emptied of its recorded tables under another patch
 * (see {@link planExport}). The tables are decoded apart and moved in only once all of them have, so a failed export
 * leaves the folder as it was. The schema is the one this package ships, or a newer one the patch keeps, fetched only with
 * `refreshSchema`; it is kept beside the patch only once every table has decoded with it.
 *
 * @throws If the patch has no such table, the schema has no such table or column, or the schema does not fit the table.
 */
export async function exportTables(options: ExportTablesOptions): Promise<ExportTablesResult> {
  const { patch, tables, tablesDir, cacheDir, refreshSchema = false, redecode = false } = options;
  const staging = join(tablesDir, STAGING_DIR);

  // What an export stopped by force left: never moved in, so never vouched for.
  await rm(staging, { recursive: true, force: true });
  await mkdir(tablesDir, { recursive: true });

  const record = await readTablesRecord(tablesDir);
  const files = new Set(await readdir(tablesDir));
  const requested = mergeTableRequests(tables);
  // The columns asked for by name, each table's: merged with a request for the table whole they are not decoded on their
  // own, yet must still be there.
  const named = new Map<string, readonly string[]>();

  for (const { name, columns } of mergeTableRequests(tables.filter((request) => typeof request !== 'string' && request.columns))) {
    named.set(name, columns!);
  }

  const state = { patch, version: packageVersion(), hasFile: (name: string) => files.has(`${name}.json`) };

  if (record && !refreshSchema && !redecode && holdsAll(record, requested, state)) {
    return { schemaCreatedAt: record.schemaCreatedAt, decoded: [], removed: [] };
  }

  // Before the bundle index: a schema that cannot be fetched fails the export at once, not after a download.
  const schema = await patchSchema(patchCacheDir(cacheDir, patch), refreshSchema);
  const plan = planExport(record, requested, { ...state, schemaCreatedAt: schema.schema.createdAt, redecode, known: (name) => knownColumns(schema, name) });

  await mkdir(staging);

  try {
    const decoded = plan.decode.length > 0 ? await decodeInto(staging, plan.decode, schema, options, named) : [];

    // Kept before anything moves: an export stopped from here on finds this schema next time.
    await schema.keep();

    if (plan.reset) {
      // Until the new record is written, one that matches no patch names every file the folder may hold, the old and the
      // new: an export stopped in between leaves a record that the next export does not hold to, so it removes them all.
      const names = [...new Set([...(record?.tables ?? []), ...plan.decode].map(({ name }) => name))].map((name) => ({ name, columns: [] }));

      await writeFileAtomic(join(tablesDir, RECORD_FILE), JSON.stringify({ patch: '', schemaCreatedAt: 0, version: '', tables: names }));
    }

    for (const name of plan.remove) {
      await rm(join(tablesDir, `${name}.json`), { force: true });
    }

    for (const { name } of plan.decode) {
      await rename(join(staging, `${name}.json`), join(tablesDir, `${name}.json`));
    }

    await writeFileAtomic(join(tablesDir, RECORD_FILE), JSON.stringify({ patch, schemaCreatedAt: schema.schema.createdAt, version: state.version, tables: [...plan.keep, ...decoded] }));
  } finally {
    await rm(staging, { recursive: true, force: true });
  }

  return { schemaCreatedAt: schema.schema.createdAt, decoded: plan.decode.map(({ name }) => name), removed: plan.remove };
}

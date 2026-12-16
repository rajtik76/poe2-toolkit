/**
 * What a tables folder holds, which `exportTables` keeps beside the tables, and the choice it makes from it: which tables
 * a request still needs decoded, and which files of the folder belong to another patch.
 */

import { join } from 'node:path';

import { readIfThere } from './readIfThere.js';

/** One table, with `columns` to decode only those. */
export interface TableRequest {
  name: string;
  columns?: readonly string[];
}

/** A table a folder holds, with the columns its file has. */
export interface RecordedTable {
  name: string;
  /** The columns the file has: those asked for, or for a table decoded whole, every one the reader gave. */
  columns: string[];
  /** Decoded whole, every column the schema named and the reader reads, rather than a list of columns. */
  whole?: boolean;
}

/** What a tables folder holds: kept by `exportTables` as `<tablesDir>/_export.json`. */
export interface TablesRecord {
  /** The patch every table there was decoded from. */
  patch: string;
  /** When dat-schema built the schema every table there was decoded with, in seconds since 1970. */
  schemaCreatedAt: number;
  /** The version of `@poe2-toolkit/ggpk` that decoded them: under another, they go and what is asked for is decoded anew. */
  version: string;
  /** Each table there, with the columns its file has. */
  tables: RecordedTable[];
}

/** No table has this name: an underscore starts no table's. */
export const RECORD_FILE = '_export.json';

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

/** What `tablesDir` holds, or null when no export has recorded it (an empty folder, or one written some other way). */
export async function readTablesRecord(tablesDir: string): Promise<TablesRecord | null> {
  const text = await readIfThere(join(tablesDir, RECORD_FILE));

  return text === null ? null : (JSON.parse(text) as TablesRecord);
}

export interface ExportPlan {
  /** The tables to decode, a table the folder holds with the columns it had as well as the ones asked for. */
  decode: TableRequest[];
  /** The tables whose files go before the decoded ones move in. */
  remove: string[];
  /**
   * The folder's record no longer holds for it: under another patch, schema or version, or decoded anew on request, or
   * with no record at all. Until the new record is written, nothing may vouch for the files.
   */
  reset: boolean;
  /** The recorded tables that stay as they are: the new record is these and the ones decoded. */
  keep: RecordedTable[];
}

/** The request that decodes a recorded table again as it is: whole, or with its columns. */
export function asRequest({ name, columns, whole }: RecordedTable): TableRequest {
  return whole ? { name } : { name, columns };
}

interface FolderState {
  patch: string;
  version: string;
  hasFile: (name: string) => boolean;
}

/**
 * The folder's table has its file and every column the request asks for: a table asked for whole only when it was decoded
 * whole, one asked for by columns when its file has them, whole or not. A column its file lacks is decoded, so a column
 * the schema does not have fails the export with its error rather than going missing.
 */
function holds(entry: RecordedTable | undefined, request: TableRequest, hasFile: (name: string) => boolean): boolean {
  if (!entry || !hasFile(entry.name)) {
    return false;
  }

  return request.columns ? request.columns.every((column) => entry.columns.includes(column)) : entry.whole === true;
}

/** A record of this patch and this version of the package: under one, the folder is added to, not decoded again. */
function current(record: TablesRecord | null, { patch, version }: FolderState): record is TablesRecord {
  return record !== null && record.patch === patch && record.version === version;
}

/**
 * The folder holds every table asked for, from this patch and this version of the package, each with its file and every
 * column asked for: nothing to decode, and no schema needed to tell.
 */
export function holdsAll(record: TablesRecord | null, requested: readonly TableRequest[], state: FolderState): boolean {
  if (!current(record, state)) {
    return false;
  }

  const entries = new Map(record.tables.map((table) => [table.name, table]));

  return requested.every((request) => holds(entries.get(request.name), request, state.hasFile));
}

/** The columns the schema names for a table, or null when it has no such table. */
export type KnownColumns = (name: string) => readonly string[] | null;

/**
 * A recorded table carried into a fresh decode: with the columns the schema still names, or dropped when it names none
 * of them or has no such table. Only a table asked for now has to decode as asked.
 */
function carried(table: RecordedTable, known: KnownColumns): TableRequest | null {
  const columns = known(table.name);

  if (!columns) {
    return null;
  }

  if (table.whole) {
    return { name: table.name };
  }

  const kept = table.columns.filter((column) => columns.includes(column));

  return kept.length > 0 ? { name: table.name, columns: kept } : null;
}

/**
 * What an export of `requested` (merged) does to a folder that holds `record`.
 *
 * - Under the record's patch, schema and version of this package, the folder is added to: a table it holds with every
 *   column asked for is not decoded again, one that lacks a column is decoded with the columns it had as well, so a
 *   request for a few columns takes none from another.
 * - Under another schema or version, or with `redecode`, every recorded table is decoded again with what is asked for,
 *   so one schema and one decoder stand behind the folder and no caller loses its tables; a recorded column the schema
 *   no longer names, and nobody asks for now, is dropped instead of failing the export.
 * - Under another patch, every recorded table goes and only what is asked for is decoded: no table of an old patch stays.
 *
 * A folder with no record keeps the files it has, which the record does not name.
 */
export function planExport(
  record: TablesRecord | null,
  requested: readonly TableRequest[],
  state: FolderState & { schemaCreatedAt: number; redecode?: boolean; known: KnownColumns },
): ExportPlan {
  const { patch, version, schemaCreatedAt, hasFile, redecode = false, known } = state;
  const fresh = (decode: TableRequest[]): ExportPlan => {
    const names = new Set(decode.map((table) => table.name));

    return { decode, remove: (record?.tables ?? []).map((table) => table.name).filter((name) => !names.has(name)), reset: true, keep: [] };
  };

  if (!record || record.patch !== patch) {
    return fresh([...requested]);
  }

  if (redecode || record.version !== version || record.schemaCreatedAt !== schemaCreatedAt) {
    const kept = record.tables.map((table) => carried(table, known)).filter((table) => table !== null);

    return fresh(mergeTableRequests([...kept, ...requested]));
  }

  const entries = new Map(record.tables.map((table) => [table.name, table]));
  const missing = requested.filter((request) => !holds(entries.get(request.name), request, hasFile));
  const names = new Set(missing.map((request) => request.name));
  // A table held whole and missing an asked-for column is decoded with its columns named, not whole again: the reader
  // checks only named columns, so one the schema lacks fails the export rather than going missing.
  const asked = new Map(missing.map((request) => [request.name, request]));
  const again = record.tables
    .filter((table) => names.has(table.name))
    .map((table) => (table.whole && asked.get(table.name)?.columns ? { name: table.name, columns: table.columns } : asRequest(table)));
  const decode = mergeTableRequests([...again, ...missing]);

  return { decode, remove: [], reset: false, keep: record.tables.filter((table) => !names.has(table.name)) };
}

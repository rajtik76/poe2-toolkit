// The SQLite database of a patch's decoded tables: one SQL table per GGG table, and the tables that help find things in
// them (_columns, _text, _paths, _tables, _meta). Built whole into a new file and moved in place: never edited.

import { existsSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** The layout of the database: raised when it changes, so a database of an older layout is built again. */
export const DB_FORMAT = 2;

/** The schema's flag of a table PoE2 has (dat-schema's `validFor`: 1 PoE1, 2 PoE2, 3 both). */
const POE2 = 2;

/** A name as SQL quotes it. */
const quoted = (name) => `"${String(name).replaceAll('"', '""')}"`;

/** The tables of the schema PoE2 has, by their name. */
export function poe2Tables(schema) {
  return new Map(schema.tables.filter((table) => (table.validFor & POE2) !== 0).map((table) => [table.name, table]));
}

/** The names of the schema's PoE2 tables whose file the bundle index holds (`data/balance/<name>.datc64`), in schema order. */
export function tablesInPatch(schema, paths) {
  const files = new Set(paths.filter((path) => path.startsWith('data/balance/') && path.endsWith('.datc64')));

  return [...poe2Tables(schema).keys()].filter((name) => files.has(`data/balance/${name.toLowerCase()}.datc64`));
}

/** What `_meta` holds of a database, or null for none, or one that is no database of this layout. */
export function readMeta(dbPath) {
  if (!existsSync(dbPath)) {
    return null;
  }

  const db = new DatabaseSync(dbPath, { readOnly: true });

  try {
    return Object.fromEntries(db.prepare('SELECT key, value FROM _meta').all().map(({ key, value }) => [key, value]));
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** Whether a database of this meta is built from this patch and schema, in this layout: nothing to build again. */
export function isCurrent(meta, { patch, schemaCreatedAt }) {
  return meta !== null && meta.patch === patch && Number(meta.schemaCreatedAt) === schemaCreatedAt && Number(meta.format) === DB_FORMAT;
}

/** A value as SQLite keeps it: an array or an object as JSON text, a boolean as 0 or 1. */
function sqlValue(value) {
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }

  return value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
}

/** The strings of a value, those of an array too: what `_text` holds. */
function stringsOf(value) {
  if (typeof value === 'string') {
    return value === '' ? [] : [value];
  }

  return Array.isArray(value) ? value.flatMap(stringsOf) : [];
}

/** One table's rows into its SQL table, its strings into `_text`, its columns into `_columns`. */
function loadTable(db, name, table, rows, statements) {
  // The columns the decoder gave (it leaves out those it cannot type), else, for no rows, those the schema names.
  const columns = rows.length > 0 ? Object.keys(rows[0]).filter((column) => column !== '_index') : table.columns.flatMap((column) => column.name ?? []);

  db.exec(`CREATE TABLE ${quoted(name)} (_index INTEGER PRIMARY KEY${columns.map((column) => `, ${quoted(column)}`).join('')})`);

  const insert = db.prepare(`INSERT INTO ${quoted(name)} VALUES (?${', ?'.repeat(columns.length)})`);

  for (const row of rows) {
    insert.run(row._index, ...columns.map((column) => sqlValue(row[column] ?? null)));

    for (const column of columns) {
      for (const text of stringsOf(row[column])) {
        statements.text.run(text, name, column, row._index);
      }
    }
  }

  for (const column of columns) {
    const described = table.columns.find((each) => each.name === column);

    statements.column.run(name, column, described?.type ?? null, described?.array ? 1 : 0, described?.references?.table ?? null);
  }

  statements.table.run(name, rows.length);
}

/**
 * Builds the database at `dbPath` from the decoded tables in `tablesDir` (`<Name>.json`, as ggpk's `exportTables` writes
 * them), the schema they were decoded with, the tables left out (`skipped`, each with why), the bundle index's paths and the meta to record (`patch`, `schemaCreatedAt`).
 * Written to a new file first: a build stopped half way leaves the database it would replace.
 */
export function buildDatabase({ dbPath, tablesDir, schema, tables, skipped = [], paths, meta, log = () => {} }) {
  const building = `${dbPath}.building`;

  rmSync(building, { force: true });

  const db = new DatabaseSync(building);

  try {
    db.exec(`
      PRAGMA journal_mode = OFF;
      PRAGMA synchronous = OFF;
      CREATE TABLE _meta (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE _tables (name TEXT PRIMARY KEY, rows INTEGER);
      CREATE TABLE _skipped (name TEXT PRIMARY KEY, reason TEXT);
      CREATE TABLE _columns (tbl TEXT, col TEXT, type TEXT, array INTEGER, refs TEXT, PRIMARY KEY (tbl, col));
      CREATE TABLE _enums (enum TEXT, value INTEGER, name TEXT, PRIMARY KEY (enum, value));
      CREATE VIRTUAL TABLE _text USING fts5 (text, tbl UNINDEXED, col UNINDEXED, row UNINDEXED, tokenize = 'unicode61');
      CREATE TABLE _paths (path TEXT PRIMARY KEY) WITHOUT ROWID;
    `);

    const schemaTables = poe2Tables(schema);
    const statements = {
      text: db.prepare('INSERT INTO _text VALUES (?, ?, ?, ?)'),
      column: db.prepare('INSERT INTO _columns VALUES (?, ?, ?, ?, ?)'),
      table: db.prepare('INSERT INTO _tables VALUES (?, ?)'),
    };

    db.exec('BEGIN');

    // The schema's enumerations: an `enumrow` column's value is one of these (`Mods.Domain` 28 is `ModDomains` UNVEILED).
    const enumerator = db.prepare('INSERT INTO _enums VALUES (?, ?, ?)');

    for (const { name, indexing, enumerators } of (schema.enumerations ?? []).filter((each) => (each.validFor & POE2) !== 0)) {
      enumerators.forEach((value, at) => {
        if (value !== null) {
          enumerator.run(name, at + indexing, value);
        }
      });
    }

    for (const name of tables) {
      loadTable(db, name, schemaTables.get(name), JSON.parse(readFileSync(join(tablesDir, `${name}.json`), 'utf8')), statements);
    }

    const skip = db.prepare('INSERT INTO _skipped VALUES (?, ?)');

    for (const { name, reason } of skipped) {
      skip.run(name, reason);
    }

    log(`${tables.length} tables, ${skipped.length} left out`);

    const path = db.prepare('INSERT INTO _paths VALUES (?)');

    for (const each of paths) {
      path.run(each);
    }

    log(`${paths.length} paths`);

    const record = db.prepare('INSERT INTO _meta VALUES (?, ?)');

    for (const [key, value] of Object.entries({ ...meta, format: DB_FORMAT, tables: tables.length, paths: paths.length })) {
      record.run(key, String(value));
    }

    db.exec('COMMIT');
  } catch (error) {
    db.close();
    rmSync(building, { force: true });

    throw error;
  }

  db.close();
  renameSync(building, dbPath);
}

/** The rows a query gives, read only, as plain objects. */
export function query(dbPath, sql, params = []) {
  const db = new DatabaseSync(dbPath, { readOnly: true });

  try {
    return db.prepare(sql).all(...params).map((row) => ({ ...row }));
  } finally {
    db.close();
  }
}

/** The rows that point at row `row` of `table`: each column `_columns` says refers to it, one value or in an array. */
export function referencesTo(dbPath, table, row) {
  const db = new DatabaseSync(dbPath, { readOnly: true });

  try {
    const columns = db.prepare("SELECT tbl, col, array FROM _columns WHERE refs = ? AND type <> 'enumrow' ORDER BY tbl, col").all(table);

    return columns.flatMap(({ tbl, col, array }) => {
      const where = array ? `EXISTS (SELECT 1 FROM json_each(${quoted(col)}) WHERE value = ?)` : `${quoted(col)} = ?`;

      return db.prepare(`SELECT _index FROM ${quoted(tbl)} WHERE ${where}`).all(row).map(({ _index }) => ({ table: tbl, column: col, row: _index }));
    });
  } finally {
    db.close();
  }
}

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { buildDataDb, dataDbPaths } from './build.mjs';
import { unpackPaths } from './bundlePaths.mjs';
import { dbOf } from './cli.mjs';
import { buildDatabase, DB_FORMAT, isCurrent, poe2Tables, query, readMeta, referencesTo, tablesInPatch } from './database.mjs';
import { decodableTables, exportSchema } from './decodable.mjs';

/** A schema as dat-schema gives it: two PoE2 tables, one of PoE1, an enumeration of each game. */
const SCHEMA = {
  createdAt: 1_797_503_541,
  tables: [
    { validFor: 2, name: 'Tags', columns: [{ name: 'Id', type: 'string', array: false, references: null }] },
    {
      validFor: 3,
      name: 'Mods',
      columns: [
        { name: 'Id', type: 'string', array: false, references: null },
        { name: 'Domain', type: 'enumrow', array: false, references: { table: 'ModDomains' } },
        { name: 'Tag', type: 'foreignrow', array: false, references: { table: 'Tags' } },
        { name: 'SpawnWeight_Tags', type: 'foreignrow', array: true, references: { table: 'Tags' } },
        { name: 'Flag', type: 'bool', array: false, references: null },
        { name: null, type: 'i32', array: false, references: null },
      ],
    },
    { validFor: 2, name: 'Empty', columns: [{ name: 'Id', type: 'string', array: false, references: null }, { name: null, type: 'i32' }] },
    { validFor: 1, name: 'Poe1Only', columns: [] },
  ],
  enumerations: [
    { validFor: 1, name: 'ModDomains', indexing: 1, enumerators: ['OLD'] },
    { validFor: 2, name: 'ModDomains', indexing: 1, enumerators: ['ITEM', null, 'UNVEILED'] },
  ],
};

const TABLES = {
  Tags: [{ _index: 0, Id: 'default' }, { _index: 1, Id: 'soul_core' }],
  Mods: [
    { _index: 0, Id: 'SoulInfluenceLife', Domain: 1, Tag: 1, SpawnWeight_Tags: [1, 0], Flag: true },
    { _index: 1, Id: 'Plain', Domain: 3, Tag: null, SpawnWeight_Tags: [0], Flag: false },
  ],
  Empty: [],
};

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'poe2-data-db-'));
  const tablesDir = join(dir, 'tables');

  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(tablesDir);

  for (const [name, rows] of Object.entries(TABLES)) {
    writeFileSync(join(tablesDir, `${name}.json`), JSON.stringify(rows));
  }

  return { dir, tablesDir, dbPath: join(dir, 'poe2.db') };
}

const build = ({ tablesDir, dbPath }, extra = {}) =>
  buildDatabase({ dbPath, tablesDir, schema: SCHEMA, tables: ['Tags', 'Mods', 'Empty'], paths: ['data/balance/mods.datc64', 'Art/Thing.dds'], meta: { patch: '1.0.0.5.3', schemaCreatedAt: SCHEMA.createdAt }, ...extra });

/** A path representation: i32 words (an index into the bases from 1, 0 toggling bases) and NUL-terminated strings. */
function reps(...parts) {
  const bytes = parts.flatMap((part) => (typeof part === 'number' ? [...new Uint8Array(new Int32Array([part]).buffer)] : [...Buffer.from(`${part}\0`)]));

  return new Uint8Array(bytes);
}

test('unpackPaths reads the bases, then the paths after their base', () => {
  assert.deepEqual(unpackPaths(reps(0, 1, 'data/', 1, 'balance/', 0, 1, 'mods.datc64', 2, 'tags.datc64', 9, 'readme.txt', 0, 1, 'art/', 0, 1, 'x.dds')), [
    'data/mods.datc64',
    'data/balance/tags.datc64',
    'readme.txt',
    'art/x.dds',
  ]);
  assert.deepEqual(unpackPaths(new Uint8Array(3)), []);
});

test("tablesInPatch keeps the schema's PoE2 tables whose file the index holds", () => {
  assert.deepEqual([...poe2Tables(SCHEMA).keys()], ['Tags', 'Mods', 'Empty']);
  assert.deepEqual(tablesInPatch(SCHEMA, ['data/balance/mods.datc64', 'data/balance/tags.datc64', 'data/balance/poe1only.datc64', 'data/balance/empty.dat']), ['Tags', 'Mods']);
});

test('decodableTables leaves out a table its schema does not read or the patch does not serve, each with why', async () => {
  // No rows: a row count of 0, then the marker the strings start with.
  const empty = new Uint8Array([0, 0, 0, 0, ...Array(8).fill(0xbb)]);
  // One row of a single byte, where the schema has a string (8 bytes) first.
  const short = new Uint8Array([1, 0, 0, 0, 1, ...Array(8).fill(0xbb)]);
  const files = { 'data/balance/empty.datc64': empty, 'data/balance/tags.datc64': short };
  const { readable, skipped } = await decodableTables(['Empty', 'Tags', 'Mods'], SCHEMA, (path) => Promise.resolve(files[path] ?? null));

  assert.deepEqual(readable, ['Empty']);
  assert.deepEqual(skipped.map(({ name }) => name), ['Tags', 'Mods']);
  assert.match(skipped[0].reason, /outside the 1-byte row/);
  assert.equal(skipped[1].reason, 'the patch does not serve its file');
  // A download that fails is no fault of the table: the build stops.
  await assert.rejects(decodableTables(['Tags'], SCHEMA, () => Promise.reject(new Error('timed out'))), /timed out/);
});

test('exportSchema gives the schema kept, or the latest in place of one the export takes no more, and keeps it', async (t) => {
  const { dir } = fixture(t);
  const path = join(dir, 'schema.json');
  const current = { version: 7, ...SCHEMA };
  const latest = { ...current, createdAt: SCHEMA.createdAt + 1 };

  t.mock.method(globalThis, 'fetch', () => Promise.resolve(new Response(JSON.stringify(latest))));
  writeFileSync(path, JSON.stringify(current));
  assert.equal((await exportSchema(dir)).createdAt, SCHEMA.createdAt);
  writeFileSync(path, JSON.stringify({ ...current, createdAt: SCHEMA.createdAt - 1 }));
  assert.equal((await exportSchema(dir)).createdAt, latest.createdAt);
  assert.equal(JSON.parse(readFileSync(path, 'utf8')).createdAt, latest.createdAt);
});

test('buildDatabase writes the rows, the columns and their keys, the enumerations, the text, the paths and the meta', (t) => {
  const paths = fixture(t);

  build(paths, { skipped: [{ name: 'Odd', reason: 'its row changed' }] });

  const rows = (sql) => query(paths.dbPath, sql);

  assert.deepEqual(rows('SELECT * FROM Mods ORDER BY _index'), [
    { _index: 0, Id: 'SoulInfluenceLife', Domain: 1, Tag: 1, SpawnWeight_Tags: '[1,0]', Flag: 1 },
    { _index: 1, Id: 'Plain', Domain: 3, Tag: null, SpawnWeight_Tags: '[0]', Flag: 0 },
  ]);
  // A table without rows takes the columns the schema names.
  assert.deepEqual(rows("SELECT name FROM pragma_table_info('Empty')").map(({ name }) => name), ['_index', 'Id']);
  assert.deepEqual(rows("SELECT col, type, array, refs FROM _columns WHERE tbl = 'Mods' ORDER BY col"), [
    { col: 'Domain', type: 'enumrow', array: 0, refs: 'ModDomains' },
    { col: 'Flag', type: 'bool', array: 0, refs: null },
    { col: 'Id', type: 'string', array: 0, refs: null },
    { col: 'SpawnWeight_Tags', type: 'foreignrow', array: 1, refs: 'Tags' },
    { col: 'Tag', type: 'foreignrow', array: 0, refs: 'Tags' },
  ]);
  assert.deepEqual(rows("SELECT value, name FROM _enums WHERE enum = 'ModDomains'"), [{ value: 1, name: 'ITEM' }, { value: 3, name: 'UNVEILED' }]);
  // Words split on underscores, not on capitals: "soul" finds soul_core, "soul*" SoulInfluenceLife too.
  assert.deepEqual(rows("SELECT tbl, col, row, text FROM _text WHERE _text MATCH 'soul'"), [{ tbl: 'Tags', col: 'Id', row: 1, text: 'soul_core' }]);
  assert.deepEqual(rows("SELECT text FROM _text WHERE _text MATCH 'soul*' ORDER BY text"), [{ text: 'SoulInfluenceLife' }, { text: 'soul_core' }]);
  assert.deepEqual(rows('SELECT path FROM _paths ORDER BY path'), [{ path: 'Art/Thing.dds' }, { path: 'data/balance/mods.datc64' }]);
  assert.deepEqual(rows('SELECT name, rows FROM _tables ORDER BY name'), [{ name: 'Empty', rows: 0 }, { name: 'Mods', rows: 2 }, { name: 'Tags', rows: 2 }]);
  assert.deepEqual(rows('SELECT * FROM _skipped'), [{ name: 'Odd', reason: 'its row changed' }]);
  assert.deepEqual(readMeta(paths.dbPath), { patch: '1.0.0.5.3', schemaCreatedAt: String(SCHEMA.createdAt), format: String(DB_FORMAT), tables: '3', paths: '2' });
});

test('referencesTo finds each row that points at a row, by a key or in a key list', (t) => {
  const paths = fixture(t);

  build(paths);
  assert.deepEqual(referencesTo(paths.dbPath, 'Tags', 1), [
    { table: 'Mods', column: 'SpawnWeight_Tags', row: 0 },
    { table: 'Mods', column: 'Tag', row: 0 },
  ]);
  assert.deepEqual(referencesTo(paths.dbPath, 'Tags', 0).map(({ row }) => row), [0, 1]);
  // An enumeration is no table: nothing points at a row of it.
  assert.deepEqual(referencesTo(paths.dbPath, 'ModDomains', 1), []);
});

test('isCurrent holds a database of the same patch, schema and layout; readMeta has none for no database or a foreign file', (t) => {
  const paths = fixture(t);

  assert.equal(readMeta(paths.dbPath), null);
  writeFileSync(paths.dbPath, '');
  assert.equal(readMeta(paths.dbPath), null);
  build(paths);

  const meta = readMeta(paths.dbPath);

  assert.equal(isCurrent(meta, { patch: '1.0.0.5.3', schemaCreatedAt: SCHEMA.createdAt }), true);
  assert.equal(isCurrent(meta, { patch: '1.0.0.5.4', schemaCreatedAt: SCHEMA.createdAt }), false);
  assert.equal(isCurrent(meta, { patch: '1.0.0.5.3', schemaCreatedAt: 1 }), false);
  assert.equal(isCurrent({ ...meta, format: String(DB_FORMAT + 1) }, { patch: '1.0.0.5.3', schemaCreatedAt: SCHEMA.createdAt }), false);
  assert.equal(isCurrent(null, { patch: '1.0.0.5.3', schemaCreatedAt: SCHEMA.createdAt }), false);
});

test('a build that fails keeps the database it would replace and leaves no file half built', (t) => {
  const paths = fixture(t);

  build(paths);
  assert.throws(() => build(paths, { tables: ['Tags', 'Missing'] }), /Missing\.json/);
  assert.equal(readMeta(paths.dbPath).tables, '3');
  assert.throws(() => query(`${paths.dbPath}.building`, 'SELECT 1'));
});

test('buildDataDb keeps a current database, and asks for the extract without its bundle index or schema', async (t) => {
  const { dir } = fixture(t);
  const extract = join(dir, 'extract');
  const where = dataDbPaths(extract, '1.0.0.5.3');
  const lines = [];

  await assert.rejects(buildDataDb({ extract, patch: '1.0.0.5.3', log: () => {} }), /setup\.mjs --patch 1\.0\.0\.5\.3/);
  mkdirSync(where.patchCache, { recursive: true });
  mkdirSync(join(extract, 'db', '1.0.0.5.3'), { recursive: true });
  writeFileSync(join(where.patchCache, 'schema.json'), JSON.stringify(SCHEMA));
  // Never read: a current database is kept before the index is opened.
  writeFileSync(join(where.patchCache, '_.index.bin'), '');
  build({ tablesDir: join(dir, 'tables'), dbPath: where.dbPath });

  assert.deepEqual(await buildDataDb({ extract, patch: '1.0.0.5.3', log: (line) => lines.push(line) }), { dbPath: where.dbPath, built: false });
  assert.match(lines[0], /is of patch 1\.0\.0\.5\.3 already/);
});

test("dbOf names --db's file, else --patch's database in the extract, else the extract's patch's, and keeps the rest", () => {
  const extract = { extract: '/x', patch: '1.0.0.5.3' };

  assert.deepEqual(dbOf(['--db', '/a.db', 'SELECT 1'], extract), { dbPath: '/a.db', rest: ['SELECT 1'] });
  assert.deepEqual(dbOf(['Tags', '--patch', '1.0.0.5.2', '7'], extract), { dbPath: '/x/db/1.0.0.5.2/poe2.db', rest: ['Tags', '7'] });
  assert.deepEqual(dbOf(['SELECT 1'], extract), { dbPath: '/x/db/1.0.0.5.3/poe2.db', rest: ['SELECT 1'] });
  assert.deepEqual(dbOf([], { extract: '/x', patch: undefined }), { dbPath: '/x/db/poe2.db', rest: [] });
});

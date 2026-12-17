/** Offline unit test for the table schema: the fetch and the per-patch file, the Path of Exile 2 tables and the named corrections. */

import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { patchSchema, tableColumns } from '../../src/datSchema';
import type { SchemaTable, TableSchema } from '../../src/datSchema';
import type { DatColumn } from '../../src/datTable';

const POE1 = 1;
const POE2 = 2;

function column(name: string | null, type: string, array = false): DatColumn {
  return { name, type, array, interval: false };
}

/** `count` unnamed columns, with `overrides` at their indexes. */
function columns(count: number, overrides: Record<number, DatColumn>): DatColumn[] {
  return Array.from({ length: count }, (_, index) => overrides[index] ?? column(null, 'i32'));
}

function schemaOf(...tables: SchemaTable[]): TableSchema {
  return { version: 7, createdAt: 1_797_289_730, tables };
}

/** A fetch that answers with `schema` as the response text, or fails with `status` when given one. */
function stubFetch(schema: unknown, status?: number) {
  const fetchMock = vi.fn(async () => (status ? { ok: false, status } : { ok: true, text: async () => JSON.stringify(schema) }) as unknown as Response);

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

const LATEST = schemaOf({ name: 'Characters', validFor: POE2, columns: [column('Id', 'string')] });
const KEPT = { ...schemaOf({ name: 'Stats', validFor: POE2, columns: [column('Id', 'string')] }), createdAt: 1_700_000_000 };

describe('patchSchema', () => {
  let dir: string;

  beforeEach(async () => {
    dir = join(await mkdtemp(join(tmpdir(), 'poe2-ggpk-schema-')), '1.0.0.4.3');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches the latest schema build the first time and keeps it beside the patch only when told to', async () => {
    const fetchMock = stubFetch(LATEST);
    const fetched = await patchSchema(dir);

    expect(fetched).toMatchObject({ schema: LATEST, path: join(dir, 'schema.json'), kept: false });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://github.com/poe-tool-dev/dat-schema/releases/download/latest/schema.min.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    await expect(readFile(join(dir, 'schema.json'))).rejects.toThrow('ENOENT');

    await fetched.keep();

    expect(JSON.parse(await readFile(join(dir, 'schema.json'), 'utf8'))).toEqual(LATEST);
  });

  it('reads the kept schema after that, without the network, and keeping it changes nothing', async () => {
    await mkdir(dir);
    await writeFile(join(dir, 'schema.json'), JSON.stringify(KEPT));
    const fetchMock = stubFetch(LATEST);
    const kept = await patchSchema(dir);

    expect(kept).toMatchObject({ schema: KEPT, kept: true });
    expect(fetchMock).not.toHaveBeenCalled();

    await kept.keep();

    expect(JSON.parse(await readFile(join(dir, 'schema.json'), 'utf8'))).toEqual(KEPT);
  });

  it('fetches again on refresh, the kept schema replaced only when told to', async () => {
    await mkdir(dir);
    await writeFile(join(dir, 'schema.json'), JSON.stringify(KEPT));
    stubFetch(LATEST);
    const refreshed = await patchSchema(dir, true);

    expect(refreshed).toMatchObject({ schema: LATEST, kept: false });
    expect(JSON.parse(await readFile(join(dir, 'schema.json'), 'utf8'))).toEqual(KEPT);

    await refreshed.keep();

    expect(JSON.parse(await readFile(join(dir, 'schema.json'), 'utf8'))).toEqual(LATEST);
  });

  it('rejects an HTTP error', async () => {
    stubFetch(null, 503);

    await expect(patchSchema(dir)).rejects.toThrow('table schema: HTTP 503');
  });

  it('rejects a fetched schema of another format version', async () => {
    stubFetch({ version: 8, createdAt: 0, tables: [] });

    await expect(patchSchema(dir)).rejects.toThrow('table schema is format 8, this package reads format 7: update @poe2-toolkit/ggpk');
  });

  it('rejects a kept schema of another format version, naming the way to replace it', async () => {
    await mkdir(dir);
    await writeFile(join(dir, 'schema.json'), JSON.stringify({ version: 6, createdAt: 0, tables: [] }));

    await expect(patchSchema(dir)).rejects.toThrow(
      `table schema is format 6, this package reads format 7: export again with refreshSchema to replace ${join(dir, 'schema.json')}`,
    );
  });

  it('rejects a kept schema it cannot read, other than a missing one', async () => {
    await mkdir(join(dir, 'schema.json'), { recursive: true });
    const fetchMock = stubFetch(LATEST);

    await expect(patchSchema(dir)).rejects.toThrow('EISDIR');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('tableColumns', () => {
  it('takes the Path of Exile 2 table when both games have one of that name', () => {
    const schema = schemaOf(
      { name: 'Mods', validFor: POE1, columns: [column('Old', 'i32')] },
      { name: 'Mods', validFor: POE2, columns: [column('New', 'i32')] },
    );

    expect(tableColumns(schema, 'Mods')).toEqual([column('New', 'i32')]);
  });

  it('falls back to the only table of that name', () => {
    const schema = schemaOf({ name: 'Tags', validFor: POE1, columns: [column('Id', 'string')] });

    expect(tableColumns(schema, 'Tags')).toEqual([column('Id', 'string')]);
  });

  it('reads a column the schema names itself by its old name too', () => {
    const schema = schemaOf({ name: 'PassiveSkills', validFor: POE2, columns: [column('Id', 'string'), column('HideConnection', 'bool')] });

    expect(tableColumns(schema, 'PassiveSkills')[1]).toEqual({ ...column('HideConnection', 'bool'), aliases: ['ApplyToArmour'] });
  });

  it('rejects a table the schema does not have', () => {
    expect(() => tableColumns(schemaOf(), 'Nope')).toThrow('the schema has no table "Nope"');
  });

  it('names the unnamed columns the toolkit reads', () => {
    const schema = schemaOf(
      { name: 'PassiveSkills', validFor: POE2, columns: columns(73, { 50: column(null, 'bool'), 72: column(null, 'foreignrow') }) },
      { name: 'QuestStaticRewards', validFor: POE2, columns: columns(2, {}) },
      {
        name: 'SoulCoreStatCategories',
        validFor: POE2,
        columns: [column('Id', 'string'), column('TargetItemClasses', 'foreignrow', true), column('Display', 'string'), column(null, 'i32')],
      },
      { name: 'ItemBoxPaperDollInventoryLayout', validFor: POE2, columns: [column('Inventory', 'foreignrow'), ...columns(7, {}), column(null, 'bool')] },
    );
    const passives = tableColumns(schema, 'PassiveSkills');

    // Read by the name tree-extractor 2.5 gave it too.
    expect(passives[50]).toEqual({ ...column('HideConnection', 'bool'), aliases: ['ApplyToArmour'] });
    expect(passives[72]).toEqual(column('GrantedItem', 'foreignrow'));
    expect(passives.filter((entry) => entry.name)).toHaveLength(2);
    expect(tableColumns(schema, 'QuestStaticRewards')).toEqual([column(null, 'i32'), column('WeaponPassives', 'i32')]);
    expect(tableColumns(schema, 'SoulCoreStatCategories')[3]).toEqual(column('ItemClassFlag', 'i32'));
    expect(tableColumns(schema, 'ItemBoxPaperDollInventoryLayout').map((entry) => entry.name)).toEqual([
      'Inventory', null, null, 'Width', 'Height', 'X', 'Y', 'CellSize', null,
    ]);
  });

  it('leaves a column alone once the schema names it, or when it is no longer the one meant', () => {
    const schema = schemaOf({
      name: 'PassiveSkills',
      validFor: POE2,
      columns: columns(73, { 50: column('Named', 'bool'), 72: column(null, 'foreignrow', true) }),
    });
    const moved = schemaOf({ name: 'PassiveSkills', validFor: POE2, columns: columns(73, { 50: column(null, 'i32') }) });

    expect(tableColumns(schema, 'PassiveSkills')[50]).toEqual(column('Named', 'bool'));
    expect(tableColumns(schema, 'PassiveSkills')[72]).toEqual(column(null, 'foreignrow', true));
    expect(tableColumns(moved, 'PassiveSkills')[50]).toEqual(column(null, 'i32'));
  });

  it('does not change the schema it was given', () => {
    const schema = schemaOf({ name: 'QuestStaticRewards', validFor: POE2, columns: columns(2, {}) });

    tableColumns(schema, 'QuestStaticRewards');

    expect(schema.tables[0]!.columns[1]!.name).toBeNull();
  });
});

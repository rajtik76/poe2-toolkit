/** Offline unit test for the table schema: the fetch, the Path of Exile 2 tables and the named corrections. */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadSchema, tableColumns } from '../../src/datSchema';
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
  return { version: 7, tables };
}

function stubFetch(response: Partial<Response>) {
  const fetchMock = vi.fn(async () => response as Response);

  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

describe('loadSchema', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches the latest schema build', async () => {
    const schema = schemaOf({ name: 'Characters', validFor: POE2, columns: [column('Id', 'string')] });
    const fetchMock = stubFetch({ ok: true, json: async () => schema });

    await expect(loadSchema()).resolves.toEqual(schema);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://github.com/poe-tool-dev/dat-schema/releases/download/latest/schema.min.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('rejects an HTTP error', async () => {
    stubFetch({ ok: false, status: 503 });

    await expect(loadSchema()).rejects.toThrow('table schema: HTTP 503');
  });

  it('rejects a schema of another format version', async () => {
    stubFetch({ ok: true, json: async () => ({ version: 8, tables: [] }) });

    await expect(loadSchema()).rejects.toThrow('table schema is format 8, this package reads format 7: update @poe2-toolkit/ggpk');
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

  it('rejects a table the schema does not have', () => {
    expect(() => tableColumns(schemaOf(), 'Nope')).toThrow('the schema has no table "Nope"');
  });

  it('names the unnamed columns the toolkit reads', () => {
    const schema = schemaOf(
      { name: 'PassiveSkills', validFor: POE2, columns: columns(73, { 50: column(null, 'bool'), 72: column(null, 'foreignrow') }) },
      { name: 'QuestStaticRewards', validFor: POE2, columns: columns(2, {}) },
    );
    const passives = tableColumns(schema, 'PassiveSkills');

    expect(passives[50]).toEqual(column('ApplyToArmour', 'bool'));
    expect(passives[72]).toEqual(column('GrantedItem', 'foreignrow'));
    expect(passives.filter((entry) => entry.name)).toHaveLength(2);
    expect(tableColumns(schema, 'QuestStaticRewards')).toEqual([column(null, 'i32'), column('WeaponPassives', 'i32')]);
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

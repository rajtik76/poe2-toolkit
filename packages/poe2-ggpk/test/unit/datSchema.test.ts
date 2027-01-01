/** Offline unit test for the table schema: the shipped build, the fetch and the per-patch file, the Path of Exile 2 tables and the old names of columns. */

import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { patchSchema, schemaEnum, tableColumns } from '../../src/datSchema';
import type { SchemaTable, TableSchema } from '../../src/datSchema';
import type { DatColumn } from '../../src/datTable';
import { shippedSchema } from '../../src/shippedSchema';

const POE1 = 1;
const POE2 = 2;

function column(name: string | null, type: string, array = false): DatColumn {
  return { name, type, array, interval: false };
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
/** What the patch keeps, of any build. */
const KEPT = schemaOf({ name: 'Stats', validFor: POE2, columns: [column('Id', 'string')] });
const SHIPPED = JSON.parse(await shippedSchema()) as TableSchema;

describe('schemaEnum', () => {
  it("names the values of Path of Exile 2's enumeration, from its first value, those without a name left out", () => {
    const enumerations = [
      { name: 'ModDomains', validFor: POE1, indexing: 1, enumerators: ['OLD'] },
      { name: 'ModDomains', validFor: POE2, indexing: 1, enumerators: ['ITEM', null, 'MONSTER'] },
      { name: 'GemTypes', validFor: POE1, indexing: 0, enumerators: ['ACTIVE', 'SUPPORT'] },
    ];

    expect(schemaEnum({ enumerations }, 'ModDomains')).toEqual({ 1: 'ITEM', 3: 'MONSTER' });
    // One PoE1 alone has is read too, as a table is.
    expect(schemaEnum({ enumerations }, 'GemTypes')).toEqual({ 0: 'ACTIVE', 1: 'SUPPORT' });
    expect(() => schemaEnum({ enumerations }, 'Gone')).toThrow('the schema has no enumeration "Gone"');
    expect(() => schemaEnum({}, 'ModDomains')).toThrow('the schema has no enumeration "ModDomains"');
  });
});

describe('patchSchema', () => {
  let dir: string;

  beforeEach(async () => {
    dir = join(await mkdtemp(join(tmpdir(), 'poe2-ggpk-schema-')), '1.0.0.4.3');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const file = () => join(dir, 'schema.json');
  const keptFile = async () => JSON.parse(await readFile(file(), 'utf8')) as TableSchema;

  async function keepFile(schema: TableSchema) {
    await mkdir(dir);
    await writeFile(file(), JSON.stringify(schema));
  }

  it('gives the build the package ships, without the network, and keeps it beside the patch only when told to', async () => {
    const fetchMock = stubFetch(LATEST);
    const shipped = await patchSchema(dir);

    expect(shipped.schema.createdAt).toBe(SHIPPED.createdAt);
    expect(shipped.latest).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(readFile(file())).rejects.toThrow('ENOENT');

    await shipped.keep();

    expect((await keptFile()).createdAt).toBe(SHIPPED.createdAt);
  });

  it('gives the kept build where it is newer than the shipped one, and keeping it changes nothing', async () => {
    const newer = { ...KEPT, createdAt: SHIPPED.createdAt + 1 };
    await keepFile(newer);
    const kept = await patchSchema(dir);

    expect(kept).toMatchObject({ schema: newer, latest: false });
    await kept.keep();
    expect(await keptFile()).toEqual(newer);
  });

  it.each([
    ['older', { ...KEPT, createdAt: SHIPPED.createdAt - 1 }],
    ['of another format', { ...KEPT, version: 8, createdAt: SHIPPED.createdAt + 1 }],
  ])('gives the shipped build in place of a kept one that is %s', async (_, kept) => {
    await keepFile(kept);
    const shipped = await patchSchema(dir);

    expect(shipped.schema.createdAt).toBe(SHIPPED.createdAt);
    expect(await keptFile()).toEqual(kept);
    await shipped.keep();
    expect((await keptFile()).createdAt).toBe(SHIPPED.createdAt);
  });

  it('fetches the latest build on refresh, the kept one replaced only when told to', async () => {
    await keepFile(KEPT);
    const fetchMock = stubFetch(LATEST);
    const refreshed = await patchSchema(dir, true);

    expect(refreshed).toMatchObject({ schema: LATEST, latest: true });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://github.com/poe-tool-dev/dat-schema/releases/download/latest/schema.min.json',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await keptFile()).toEqual(KEPT);

    await refreshed.keep();

    expect(await keptFile()).toEqual(LATEST);
  });

  it('rejects an HTTP error', async () => {
    stubFetch(null, 503);

    await expect(patchSchema(dir, true)).rejects.toThrow('table schema: HTTP 503');
  });

  it('rejects a fetched schema of another format version', async () => {
    stubFetch({ version: 8, createdAt: 0, tables: [] });

    await expect(patchSchema(dir, true)).rejects.toThrow('table schema is format 8, this package reads format 7: update @poe2-toolkit/ggpk');
  });

  it('rejects a kept schema it cannot read, other than a missing one', async () => {
    await mkdir(file(), { recursive: true });

    await expect(patchSchema(dir)).rejects.toThrow('EISDIR');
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

  it("reads the icon of a quest's passive by the toolkit's name once the schema names it QuestIcon", () => {
    const columns = [...Array.from({ length: 6 }, () => column(null, 'bool')), column('QuestIcon', 'string')];
    const schema = schemaOf({ name: 'PassiveSkillQuestStaticRewards', validFor: POE2, columns });

    expect(tableColumns(schema, 'PassiveSkillQuestStaticRewards').at(-1)).toEqual({ ...column('QuestIcon', 'string'), aliases: ['Icon'] });
  });

  it('does not change the schema it was given, and names no column the schema leaves unnamed', () => {
    const schema = schemaOf({ name: 'PassiveSkills', validFor: POE2, columns: [column(null, 'bool'), column('HideConnection', 'bool')] });

    expect(tableColumns(schema, 'PassiveSkills')[0]).toEqual(column(null, 'bool'));
    expect(schema.tables[0]!.columns[1]).toEqual(column('HideConnection', 'bool'));
  });
});

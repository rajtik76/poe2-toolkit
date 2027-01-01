/** Offline unit test for the table schema: the fetch and the per-patch file, the Path of Exile 2 tables and the old names of columns. */

import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { patchSchema, schemaEnum, tableColumns } from '../../src/datSchema';
import type { SchemaTable, TableSchema } from '../../src/datSchema';
import type { DatColumn } from '../../src/datTable';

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
const KEPT = { ...schemaOf({ name: 'Stats', validFor: POE2, columns: [column('Id', 'string')] }), createdAt: 1_797_503_541 };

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

  it('fetches the latest in place of a kept build older than the toolkit reads, as on refresh', async () => {
    await mkdir(dir);
    await writeFile(join(dir, 'schema.json'), JSON.stringify({ ...KEPT, createdAt: 1_797_503_540 }));
    stubFetch(LATEST);
    const replaced = await patchSchema(dir);

    expect(replaced).toMatchObject({ schema: LATEST, kept: false });
    await replaced.keep();
    expect(JSON.parse(await readFile(join(dir, 'schema.json'), 'utf8'))).toEqual(LATEST);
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

  it('names a column the toolkit knows by position, only while the schema leaves it unnamed there and of that type', () => {
    const at = (last: DatColumn) => tableColumns(schemaOf({ name: 'GrantedEffectsPerLevel', validFor: POE2, columns: [...Array.from({ length: 23 }, () => column(null, 'i32')), last] }), 'GrantedEffectsPerLevel');

    expect(at(column(null, 'i32')).at(-1)).toEqual(column('AdditionalAttackTime', 'i32'));
    expect(at(column(null, 'i32'))[22]).toEqual(column(null, 'i32'));
    expect([column('Named', 'i32'), column(null, 'f32'), column(null, 'i32', true)].map((last) => at(last).at(-1))).toEqual([
      column('Named', 'i32'), column(null, 'f32'), column(null, 'i32', true),
    ]);
  });

  it("names the texts and the icon of a quest's passive", () => {
    const types = ['foreignrow', 'foreignrow', 'string', 'foreignrow', 'string', 'bool', 'string'];
    const columns = tableColumns(schemaOf({ name: 'PassiveSkillQuestStaticRewards', validFor: POE2, columns: types.map((type) => column(null, type)) }), 'PassiveSkillQuestStaticRewards');

    expect(columns.map(({ name }) => name)).toEqual([null, null, 'UnlockText', null, 'Description', null, 'Icon']);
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

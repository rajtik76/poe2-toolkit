/** Offline unit test for what a tables folder holds and the export planned from it. */

import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { asRequest, holdsAll, mergeTableRequests, planExport, readTablesRecord } from '../../src/tablesRecord';
import type { TablesRecord } from '../../src/tablesRecord';

const PATCH = '1.0.0.4.3';

/** A folder of three tables of the patch, one of them decoded whole, with one schema. */
const RECORD: TablesRecord = {
  patch: PATCH,
  schemaCreatedAt: 100,
  version: '1.10.0',
  tables: [{ name: 'Mods', columns: ['Id', 'Domain'] }, { name: 'Stats', columns: ['Id'] }, { name: 'Tags', columns: ['Id', 'Name'], whole: true }],
};

const same = { patch: PATCH, schemaCreatedAt: 100, version: '1.10.0', hasFile: () => true };

/** A schema that names every column of every table but `Tags`, and only `Id` of `Mods`. */
const known = (name: string) => (name === 'Tags' ? null : name === 'Mods' ? ['Id'] : ['Id', 'Text', 'Level', 'Domain']);

const planned = { ...same, known };

describe('holdsAll', () => {
  it('holds every table asked for with every column, a table decoded whole the columns it gave and a request for it whole', () => {
    expect(holdsAll(RECORD, [{ name: 'Stats', columns: ['Id'] }, { name: 'Tags', columns: ['Name'] }], same)).toBe(true);
    expect(holdsAll(RECORD, [{ name: 'Tags' }], same)).toBe(true);
  });

  it('does not hold a missing column, table or file, a column a whole table lacks, or a table asked for whole it holds some columns of', () => {
    expect(holdsAll(RECORD, [{ name: 'Mods', columns: ['Level'] }], same)).toBe(false);
    expect(holdsAll(RECORD, [{ name: 'Words', columns: ['Text'] }], same)).toBe(false);
    expect(holdsAll(RECORD, [{ name: 'Tags' }], { ...same, hasFile: (name) => name !== 'Tags' })).toBe(false);
    expect(holdsAll(RECORD, [{ name: 'Tags', columns: ['NewColumn'] }], same)).toBe(false);
    expect(holdsAll(RECORD, [{ name: 'Stats' }], same)).toBe(false);
  });

  it('holds nothing for another patch or version of the package, or with no record', () => {
    const requested = [{ name: 'Stats', columns: ['Id'] }];

    expect(holdsAll(RECORD, requested, { ...same, patch: '1.0.0.5' })).toBe(false);
    expect(holdsAll(RECORD, requested, { ...same, version: '1.10.1' })).toBe(false);
    expect(holdsAll(null, requested, same)).toBe(false);
  });
});

describe('planExport', () => {
  it('adds to the folder under its patch, schema and version: a table missing a column keeps the columns it had', () => {
    const plan = planExport(RECORD, [{ name: 'Mods', columns: ['Level'] }, { name: 'Stats', columns: ['Id'] }, { name: 'Tags', columns: ['New'] }], planned);

    expect(plan).toEqual({
      decode: [{ name: 'Mods', columns: ['Id', 'Domain', 'Level'] }, { name: 'Tags', columns: ['Id', 'Name', 'New'] }],
      remove: [],
      reset: false,
      keep: [{ name: 'Stats', columns: ['Id'] }],
    });
  });

  it('decodes a table the folder does not hold, or whose file is gone, a whole one whole again', () => {
    const plan = planExport(RECORD, [{ name: 'Words', columns: ['Text'] }, { name: 'Tags' }], { ...planned, hasFile: (name) => name !== 'Tags' });

    expect(plan.decode).toEqual([{ name: 'Tags' }, { name: 'Words', columns: ['Text'] }]);
  });

  it('decodes every recorded table again under another schema, version or on request, dropping what the schema no longer names', () => {
    const requested = [{ name: 'Stats', columns: ['Text'] }];

    for (const state of [{ ...planned, schemaCreatedAt: 200 }, { ...planned, version: '1.10.1' }, { ...planned, redecode: true }]) {
      // Mods keeps the column the schema still names, Tags is gone from the schema and goes.
      expect(planExport(RECORD, requested, state)).toEqual({
        decode: [{ name: 'Mods', columns: ['Id'] }, { name: 'Stats', columns: ['Id', 'Text'] }],
        remove: ['Tags'],
        reset: true,
        keep: [],
      });
    }
  });

  it('drops a recorded table none of whose columns the schema still names, and decodes one recorded whole whole again', () => {
    const plan = planExport(
      { ...RECORD, tables: [{ name: 'Mods', columns: ['Domain'] }, { name: 'Stats', columns: ['Id'], whole: true }] },
      [],
      { ...planned, redecode: true },
    );

    expect(plan.decode).toEqual([{ name: 'Stats' }]);
    expect(plan.remove).toEqual(['Mods']);
  });

  it('starts the folder again under another patch: every recorded table goes, only the request is decoded', () => {
    const requested = [{ name: 'Stats', columns: ['Text'] }];

    expect(planExport(RECORD, requested, { ...planned, patch: '1.0.0.5' })).toEqual({ decode: requested, remove: ['Mods', 'Tags'], reset: true, keep: [] });
  });

  it('removes nothing from a folder with no record', () => {
    const requested = [{ name: 'Stats', columns: ['Id'] }];

    expect(planExport(null, requested, planned)).toEqual({ decode: requested, remove: [], reset: true, keep: [] });
  });
});

describe('asRequest', () => {
  it('asks for a table decoded whole whole again, any other by its columns', () => {
    expect(asRequest({ name: 'Tags', columns: ['Id'], whole: true })).toEqual({ name: 'Tags' });
    expect(asRequest({ name: 'Stats', columns: ['Id'] })).toEqual({ name: 'Stats', columns: ['Id'] });
  });
});

describe('readTablesRecord', () => {
  it('reads the record beside the tables, or null when there is none', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-record-'));

    await expect(readTablesRecord(dir)).resolves.toBeNull();

    await writeFile(join(dir, '_export.json'), JSON.stringify(RECORD));

    await expect(readTablesRecord(dir)).resolves.toEqual(RECORD);
  });
});

describe('mergeTableRequests', () => {
  it('asks for a table once, with the columns of every request, in the order the tables first come', () => {
    expect(
      mergeTableRequests([
        { name: 'Stats', columns: ['Id'] },
        { name: 'Mods', columns: ['Id'] },
        { name: 'Stats', columns: ['Text', 'Id'] },
      ]),
    ).toEqual([
      { name: 'Stats', columns: ['Id', 'Text'] },
      { name: 'Mods', columns: ['Id'] },
    ]);
  });

  it('decodes every column of a table any request names alone, whichever comes first', () => {
    expect(mergeTableRequests(['Stats', { name: 'Stats', columns: ['Id'] }])).toEqual([{ name: 'Stats' }]);
    expect(mergeTableRequests([{ name: 'Stats', columns: ['Id'] }, { name: 'Stats' }])).toEqual([{ name: 'Stats' }]);
  });
});

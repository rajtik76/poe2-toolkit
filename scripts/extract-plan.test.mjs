import assert from 'node:assert/strict';
import { test } from 'node:test';

import { configAfter, planExport } from './golden-fixtures/extract-plan.mjs';

const PATCH = '1.0.0.4.3';

/** A full extract of the patch: the tables of the item and the tree extractors, decoded with one schema. */
const FULL = {
  patch: PATCH,
  schemaCreatedAt: 100,
  tables: [
    { name: 'Mods', columns: ['Id', 'Domain'] },
    { name: 'Stats', columns: ['Id'] },
    { name: 'PassiveSkills', columns: ['Id', 'Name'] },
  ],
};

const everyFile = () => true;

/** The patch keeps the schema the extract was decoded with. */
const same = { patch: PATCH, keptSchemaCreatedAt: 100, hasFile: everyFile };

test('a run for a few extractors decodes nothing the extract already holds, and keeps the rest', () => {
  const plan = planExport(FULL, [{ name: 'PassiveSkills', columns: ['Id'] }, { name: 'Stats', columns: ['Id'] }], same);

  assert.deepEqual(plan, { keep: true, decode: [] });
});

test('a table missing a column is decoded with the columns it had and the new one', () => {
  const plan = planExport(FULL, [{ name: 'PassiveSkills', columns: ['Icon'] }, { name: 'Stats', columns: ['Id'] }], same);

  assert.deepEqual(plan, { keep: true, decode: [{ name: 'PassiveSkills', columns: ['Id', 'Name', 'Icon'] }] });
});

test('a table the extract does not hold, or whose file is gone, is decoded', () => {
  const hasFile = (name) => name !== 'Stats';
  const plan = planExport(FULL, [{ name: 'Tags', columns: ['Id'] }, { name: 'Stats', columns: ['Id'] }], { ...same, hasFile });

  assert.deepEqual(plan, {
    keep: true,
    decode: [
      { name: 'Stats', columns: ['Id'] },
      { name: 'Tags', columns: ['Id'] },
    ],
  });
});

test('another patch, or no extract, starts from nothing', () => {
  const requested = [{ name: 'Stats', columns: ['Id'] }];

  assert.deepEqual(planExport(FULL, requested, { ...same, patch: '1.0.0.5' }), { keep: false, decode: requested });
  assert.deepEqual(planExport(null, requested, same), { keep: false, decode: requested });
});

test('refreshing the schema decodes every table of the extract and the request', () => {
  const plan = planExport(FULL, [{ name: 'Stats', columns: ['Text'] }], { ...same, refreshSchema: true });

  assert.deepEqual(plan, {
    keep: true,
    decode: [
      { name: 'Mods', columns: ['Id', 'Domain'] },
      { name: 'Stats', columns: ['Id', 'Text'] },
      { name: 'PassiveSkills', columns: ['Id', 'Name'] },
    ],
  });
});

test('a config without tables holds none', () => {
  const plan = planExport({ patch: PATCH, schemaCreatedAt: 100 }, [{ name: 'Stats', columns: ['Id'] }], same);

  assert.deepEqual(plan, { keep: true, decode: [{ name: 'Stats', columns: ['Id'] }] });
  assert.deepEqual(planExport({ patch: PATCH }, [], { ...same, refreshSchema: true }), { keep: true, decode: [] });
});

test('a table to decode under another kept schema, or none, decodes every table in the one export', () => {
  const requested = [{ name: 'Tags', columns: ['Id'] }];
  const all = [...FULL.tables, { name: 'Tags', columns: ['Id'] }];

  assert.deepEqual(planExport(FULL, requested, { ...same, keptSchemaCreatedAt: 200 }), { keep: true, decode: all });
  assert.deepEqual(planExport(FULL, requested, { ...same, keptSchemaCreatedAt: null }), { keep: true, decode: all });
  assert.deepEqual(planExport({ ...FULL, schemaCreatedAt: undefined }, requested, same), { keep: true, decode: all });
});

test('another kept schema alone decodes nothing while every table is there', () => {
  assert.deepEqual(planExport(FULL, [{ name: 'Stats', columns: ['Id'] }], { ...same, keptSchemaCreatedAt: null }), { keep: true, decode: [] });
});

test('the config after a run lists every table the extract holds', () => {
  const decoded = [{ name: 'PassiveSkills', columns: ['Icon'] }, { name: 'Tags', columns: ['Id'] }];

  assert.deepEqual(configAfter(FULL, { keep: true, decoded, patch: PATCH, schemaCreatedAt: 100 }), {
    patch: PATCH,
    schemaCreatedAt: 100,
    tables: [
      { name: 'Mods', columns: ['Id', 'Domain'] },
      { name: 'Stats', columns: ['Id'] },
      { name: 'PassiveSkills', columns: ['Id', 'Name', 'Icon'] },
      { name: 'Tags', columns: ['Id'] },
    ],
  });
  assert.deepEqual(configAfter(FULL, { keep: false, decoded, patch: '1.0.0.5', schemaCreatedAt: 200 }), {
    patch: '1.0.0.5',
    schemaCreatedAt: 200,
    tables: decoded,
  });
  assert.deepEqual(configAfter(null, { keep: true, decoded, patch: PATCH, schemaCreatedAt: 100 }).tables, decoded);
});

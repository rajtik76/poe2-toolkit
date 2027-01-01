#!/usr/bin/env node
// Takes over dat-schema's latest build as the one ggpk ships (packages/poe2-ggpk/schema/schema.json), once the live patch
// decodes with it and every suite passes. The suites compare against what the schema shipped so far gives, blessed just
// before, so a build that changes any output fails them. On a failure the file is put back.
//
// All of it happens in a temporary folder: the extract and the golden data of the working copy stay as they are. It
// downloads the patch afresh. Needs `npm run build` first.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { patchSchema } from '../packages/poe2-ggpk/dist/datSchema.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const schemaDir = join(root, 'packages/poe2-ggpk/schema');
const file = join(schemaDir, 'schema.json');
const shipped = readFileSync(file, 'utf8');
const latest = await patchSchema(schemaDir, true);
const dated = createdAt => new Date(createdAt * 1000).toISOString();
const from = JSON.parse(shipped).createdAt;
const to = latest.schema.createdAt;

if (to <= from) {
  console.log(`ggpk ships dat-schema's latest build already (${dated(from)}).`);
  process.exit();
}

const work = mkdtempSync(join(tmpdir(), 'poe2-update-schema-'));
const env = {
  ...process.env,
  POE2_GGPK_EXTRACT: join(work, 'extract'),
  POE2_DATA_GOLDEN: join(work, 'golden/data'),
  POE2_TREE_GOLDEN: join(work, 'golden/tree'),
  POE2_TREE_DATA: join(work, 'golden/tree/data.json'),
};

function run(label, command, ...args) {
  console.log(`\n▶ ${label}`);

  return spawnSync(command, args, { cwd: root, stdio: 'inherit', env }).status === 0;
}

const setup = (label, ...args) => run(label, process.execPath, 'scripts/golden-fixtures/setup.mjs', ...args);
let taken = false;

try {
  // A patch that changed a table does not decode with the old build, which is then the reason for the new one.
  const compared = setup(`The live patch blessed with the build of ${dated(from)}`, '--bless');

  await latest.keep();
  // Without --redecode the extract decoded with the old build is taken as it is: same patch, same columns.
  taken = setup(`The live patch with the build of ${dated(to)}`, '--redecode', ...(compared ? [] : ['--bless'])) && run('The suites', 'npm', 'test');

  if (taken && !compared) {
    console.warn('\nWARNING: the build shipped so far does not read the live patch, so nothing was compared with its output.');
  }
} finally {
  if (!taken) {
    writeFileSync(file, shipped);
  }

  rmSync(work, { recursive: true, force: true });
}

if (!taken) {
  console.error(`\nNot taken over: ggpk keeps dat-schema's build of ${dated(from)}.`);
  process.exit(1);
}

console.log(`\nggpk now ships dat-schema's build of ${dated(to)}, ${dated(from)} before. Name it in its CHANGELOG.md and commit it.`);

// Bootstraps the fixtures the characterization/golden suites need: a decoded GGPK extract and, with --bless, golden
// output derived from it. Everything lives outside git (.ggpk-extract/, .golden-fixtures/): the repo ships no game data.
//
//   node scripts/golden-fixtures/setup.mjs             # fetch/reuse the extract
//   node scripts/golden-fixtures/setup.mjs --bless      # + (re)generate golden fixtures
//   node scripts/golden-fixtures/setup.mjs --patch latest --bless
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor   # only the tables it reads
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor,@poe2-toolkit/gem-extractor
//   node scripts/golden-fixtures/setup.mjs --prune-cache   # drop the bundles of every other patch
//   node scripts/golden-fixtures/setup.mjs --refresh-schema   # decode again with the latest table schema
//
// Env paths the suites read (defaults already match, see docs/GOLDEN_FIXTURES.md):
//   POE2_GGPK_EXTRACT, POE2_DATA_GOLDEN, POE2_TREE_GOLDEN, POE2_TREE_DATA

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = fileURLToPath(new URL('./', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const EXTRACT_DIR = join(REPO_ROOT, '.ggpk-extract');
const GOLDEN_DIR = join(REPO_ROOT, '.golden-fixtures');
const DATA_GOLDEN_DIR = join(GOLDEN_DIR, 'data');
const TREE_GOLDEN_DIR = join(GOLDEN_DIR, 'tree');
const BIN_DIR = join(REPO_ROOT, 'node_modules/.bin');

/** The packages that read GGPK tables; --bless runs them all, so it needs the tables of every one. */
const EXTRACTORS = [
  '@poe2-toolkit/tree-extractor',
  '@poe2-toolkit/item-extractor',
  '@poe2-toolkit/gem-extractor',
  '@poe2-toolkit/rune-extractor',
  '@poe2-toolkit/mod-extractor',
  '@poe2-toolkit/tooltip-extractor',
];

const args = process.argv.slice(2);
const bless = args.includes('--bless');
const patchFlagIndex = args.indexOf('--patch');
const patchOverride = patchFlagIndex >= 0 ? args[patchFlagIndex + 1] : undefined;

const manifest = JSON.parse(readFileSync(join(SCRIPT_DIR, 'config.json'), 'utf8'));
const pinned = patchOverride || manifest.patch || 'latest';
const pruneCache = args.includes('--prune-cache');
// The schema a patch was first decoded with stays in its bundle cache; this replaces it and decodes the tables again.
const refreshSchema = args.includes('--refresh-schema');
const tablesFromIndex = args.indexOf('--tables-from');
const tablesFrom = tablesFromIndex >= 0 ? args[tablesFromIndex + 1]?.split(',') : undefined;

if (tablesFrom && bless) {
  throw new Error('--bless runs every extractor, so it needs every table: drop --tables-from');
}

// Every extractor names the columns it reads per table (GGPK_COLUMNS); decoding only those of a few packages spares a
// build that needs a few, and a column no extractor reads can never fail the export.
const tables = await tablesOf(tablesFrom ?? EXTRACTORS);

// "latest" (default) asks the patch server what it serves now. A literal pin 404s as soon as GGG ships an update, so it is opt-in.
const patch = pinned === 'latest' ? await livePatch() : pinned;

/** A workspace package, imported only when needed: it resolves to its dist/, which exists only after a build. */
async function built(pkg) {
  try {
    return await import(pkg);
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') {
      throw new Error(`${pkg} is not built - run "npm run build" first`, { cause: error });
    }

    throw error;
  }
}

async function livePatch() {
  const { currentPatch } = await built('@poe2-toolkit/patch-version');

  const version = await currentPatch();
  console.log(`Patch server is serving ${version}.`);

  return version;
}

/** The tables and columns the packages read, one entry per table. Their dist/ must be built, like patch-version's above. */
async function tablesOf(pkgs) {
  const { mergeTableRequests } = await built('@poe2-toolkit/ggpk');
  const requested = [];

  for (const pkg of pkgs) {
    requested.push(...(await built(pkg)).GGPK_COLUMNS);
  }

  return mergeTableRequests(requested);
}

function step(label, command, cmdArgs, options = {}) {
  console.log(`\n▶ ${label}`);
  execFileSync(command, cmdArgs, { stdio: 'inherit', ...options });
}

const extractTablesDir = join(EXTRACT_DIR, 'tables/English');
const extractCacheDir = join(EXTRACT_DIR, '.cache');
const configPath = join(EXTRACT_DIR, 'config.json');

// What the extract on disk was decoded from and with, if there is one.
const previous = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : null;
const { configAfter, planExport } = await import('./extract-plan.mjs');
const hasFile = (name) => existsSync(join(extractTablesDir, `${name}.json`));
// The schema the patch keeps beside its bundles (see @poe2-toolkit/ggpk's README): when it is not the one the extract
// was decoded with, every table is decoded again with it.
const keptSchemaPath = join(extractCacheDir, patch, 'schema.json');
const keptSchemaCreatedAt = existsSync(keptSchemaPath) ? JSON.parse(readFileSync(keptSchemaPath, 'utf8')).createdAt : null;
const plan = planExport(previous, tables, { patch, refreshSchema, keptSchemaCreatedAt, hasFile });

if (plan.decode.length === 0) {
  console.log(`Extract already present for patch ${patch}, skipping table export.`);
} else {
  const { exportTables } = await built('@poe2-toolkit/ggpk');

  console.log(`\n▶ export ${plan.decode.length} GGPK tables for patch ${patch}`);
  // Decoded beside the extract first: a run that fails (no network for the schema, a column the schema lacks) leaves the
  // extract there as it was, its config still saying what it is.
  const freshTablesDir = `${extractTablesDir}.new`;

  rmSync(freshTablesDir, { recursive: true, force: true });
  // One export: a schema fetched now is kept only once every table of it has decoded.
  const { schemaCreatedAt } = await exportTables({
    patch,
    tables: plan.decode,
    tablesDir: freshTablesDir,
    cacheDir: extractCacheDir,
    refreshSchema,
  });

  // The config goes first and comes back last: while the tables are being moved nothing says what they are, so a run
  // stopped in between is never taken for a finished extract.
  rmSync(configPath, { force: true });

  if (plan.keep) {
    // The same patch: the new files take the place of their old ones, every other table stays.
    mkdirSync(extractTablesDir, { recursive: true });

    for (const file of readdirSync(freshTablesDir)) {
      renameSync(join(freshTablesDir, file), join(extractTablesDir, file));
    }

    rmSync(freshTablesDir, { recursive: true, force: true });
  } else {
    // Another patch: no table of the one before may stay beside the new ones.
    rmSync(extractTablesDir, { recursive: true, force: true });
    renameSync(freshTablesDir, extractTablesDir);
  }

  // Which dat-schema build decoded the tables: two exports of one patch differ only when this does.
  const config = configAfter(previous, { keep: plan.keep, decoded: plan.decode, patch, schemaCreatedAt });
  writeFileSync(`${configPath}.tmp`, JSON.stringify(config, null, 2));
  renameSync(`${configPath}.tmp`, configPath);
}

// The bundle cache keeps a folder per patch and nothing ever empties it. A build server that only ever needs the live
// patch asks for the others to go; a developer's machine keeps them.
if (pruneCache && existsSync(extractCacheDir)) {
  // Only what the cache itself makes: a folder named by a patch version. Anything else in there is not ours to delete.
  const others = readdirSync(extractCacheDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+(\.\d+)+$/.test(entry.name) && entry.name !== patch)
    .map((entry) => entry.name);

  for (const cached of others) {
    console.log(`Pruning the bundle cache of patch ${cached}`);
    rmSync(join(extractCacheDir, cached), { recursive: true, force: true });
  }
}

if (!bless) {
  console.log(`\n✓ Extract ready at ${EXTRACT_DIR}`);
  process.exit(0);
}

function requireBuilt(bin) {
  const path = join(BIN_DIR, bin);

  if (!existsSync(path)) {
    throw new Error(`${bin} not found - run "npm run build" first`);
  }

  return path;
}

const tablesDir = extractTablesDir;
const cacheDir = extractCacheDir;

mkdirSync(DATA_GOLDEN_DIR, { recursive: true });

function blessData(label, bin) {
  const scratch = join(GOLDEN_DIR, `.scratch-${label}`);
  rmSync(scratch, { recursive: true, force: true });

  step(`bless ${label} data`, 'node', [
    requireBuilt(bin),
    '--patch', patch,
    '--tables', tablesDir,
    '--cache', cacheDir,
    '--out', scratch,
  ]);

  for (const file of readdirSync(scratch)) {
    if (file.endsWith('.json')) {
      renameSync(join(scratch, file), join(DATA_GOLDEN_DIR, file));
    }
  }

  rmSync(scratch, { recursive: true, force: true });
}

blessData('items', 'poe2-item-extract');
blessData('gems', 'poe2-gem-extract');
blessData('runes', 'poe2-rune-extract');
blessData('mods', 'poe2-mod-extract');
blessData('tooltips', 'poe2-tooltip-extract');

rmSync(TREE_GOLDEN_DIR, { recursive: true, force: true });
step('bless tree data + art', 'node', [
  requireBuilt('poe2-tree-extract'),
  '--patch', patch,
  '--tables', tablesDir,
  '--cache', cacheDir,
  '--out', TREE_GOLDEN_DIR,
]);

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const pngs = [
  ...readdirSync(join(TREE_GOLDEN_DIR, 'assets')).filter((f) => f.endsWith('.png')).map((f) => `assets/${f}`),
  ...readdirSync(join(TREE_GOLDEN_DIR, 'centre')).filter((f) => f.endsWith('.png')).map((f) => `centre/${f}`),
];
const manifestLines = pngs.map((rel) => `${sha256File(join(TREE_GOLDEN_DIR, rel))}  ${rel}`);
writeFileSync(join(TREE_GOLDEN_DIR, 'png.sha256'), `${manifestLines.join('\n')}\n`);

console.log(
  `\n✓ Golden fixtures blessed for patch ${patch}\n` +
    `  data: ${DATA_GOLDEN_DIR}\n` +
    `  tree: ${TREE_GOLDEN_DIR} (${pngs.length} PNGs hashed)\n` +
    '\nNothing here is committed - .ggpk-extract/ and .golden-fixtures/ stay gitignored.',
);

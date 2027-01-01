// Bootstraps the fixtures the characterization/golden suites need: a decoded GGPK extract and, with --bless, golden
// output derived from it. Everything lives outside git (.ggpk-extract/, .golden-fixtures/): the repo ships no game data.
//
//   node scripts/golden-fixtures/setup.mjs             # fetch/reuse the extract
//   node scripts/golden-fixtures/setup.mjs --bless      # + (re)generate golden fixtures
//   node scripts/golden-fixtures/setup.mjs --patch latest --bless
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor   # only the tables it reads
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor,@poe2-toolkit/gem-extractor
//   node scripts/golden-fixtures/setup.mjs --prune-cache   # drop the bundles of every other patch
//   node scripts/golden-fixtures/setup.mjs --refresh-schema   # decode with the latest table schema
//   node scripts/golden-fixtures/setup.mjs --redecode   # decode every table again, after a change to the decoder
//   node scripts/golden-fixtures/setup.mjs --bless --bless-release   # bless with the extractors of the last npm release
//   node scripts/golden-fixtures/setup.mjs --db   # + the SQLite database of every table (scripts/data-db), kept if current
//   node scripts/golden-fixtures/setup.mjs --db --force-db   # + that database built again
//
// Env paths the suites read, which this script writes to as well (defaults already match, see docs/GOLDEN_FIXTURES.md):
//   POE2_GGPK_EXTRACT, POE2_DATA_GOLDEN, POE2_TREE_GOLDEN, POE2_TREE_DATA

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = fileURLToPath(new URL('./', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const EXTRACT_DIR = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const DATA_GOLDEN_DIR = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TREE_GOLDEN_DIR = process.env.POE2_TREE_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/tree');

/** The packages that read GGPK tables; --bless runs them all, so it needs the tables of every one. */
const EXTRACTORS = [
  '@poe2-toolkit/tree-extractor',
  '@poe2-toolkit/item-extractor',
  '@poe2-toolkit/gem-extractor',
  '@poe2-toolkit/rune-extractor',
  '@poe2-toolkit/mod-extractor',
  '@poe2-toolkit/tooltip-extractor',
  '@poe2-toolkit/paperdoll-extractor',
];

/**
 * Tables and columns no extractor reads: a suite holds a constant of a package to them (mod-extractor's AFFIX_LIMITS and
 * MOD_COUNTS, item-extractor's ITEM_RARITIES, tooltip-core's RARITY_FRAMES and NODE_FRAMES).
 */
const TEST_TABLES = [
  { name: 'Rarity', columns: ['Id', 'MinMods', 'MaxMods', 'MaxPrefix', 'MaxSuffix'] },
  { name: 'ItemFrameType', columns: ['Id', 'Rarity'] },
  { name: 'PassiveSkillTreeNodeFrameArt', columns: ['Id', 'Header'] },
];

const args = process.argv.slice(2);
const bless = args.includes('--bless');
const patchFlagIndex = args.indexOf('--patch');
const patchOverride = patchFlagIndex >= 0 ? args[patchFlagIndex + 1] : undefined;

const manifest = JSON.parse(readFileSync(join(SCRIPT_DIR, 'config.json'), 'utf8'));
const pinned = patchOverride || manifest.patch || 'latest';
const pruneCacheFlag = args.includes('--prune-cache');
// The tables are decoded with the schema ggpk ships; this fetches dat-schema's latest in its place, kept in the patch's
// bundle cache, and a build other than the one the extract was decoded with decodes every table again.
const refreshSchema = args.includes('--refresh-schema');
// Decodes every table again, as after a change to the decoder in this working copy.
const redecode = args.includes('--redecode');
const tablesFromIndex = args.indexOf('--tables-from');
const tablesFrom = tablesFromIndex >= 0 ? args[tablesFromIndex + 1]?.split(',') : undefined;
// The extractors that bless: this working copy's by default, or with --bless-release those of the last npm release,
// installed into a temporary folder, so the suites compare this working copy against the release.
const blessRelease = args.includes('--bless-release');

if (blessRelease && !bless) {
  throw new Error('--bless-release names the extractors that bless: add --bless');
}

if (tablesFrom && bless) {
  throw new Error('--bless runs every extractor, so it needs every table: drop --tables-from');
}

// Every extractor names the columns it reads per table (GGPK_COLUMNS); decoding only those of a few packages spares a
// build that needs a few, and a column no extractor reads can never fail the export.
const tables = tablesFrom ? await tablesOf(tablesFrom) : [...(await tablesOf(EXTRACTORS)), ...TEST_TABLES];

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

/**
 * The tables and columns the packages read, every package's requests as they come: exportTables merges them itself,
 * and checks the columns one package names for a table another reads whole only when it sees both. Their dist/ must be
 * built, like patch-version's above.
 */
async function tablesOf(pkgs) {
  const requested = [];

  for (const pkg of pkgs) {
    requested.push(...(await built(pkg)).GGPK_COLUMNS);
  }

  return requested;
}

function step(label, command, cmdArgs, options = {}) {
  console.log(`\n▶ ${label}`);
  execFileSync(command, cmdArgs, { stdio: 'inherit', ...options });
}

const extractTablesDir = join(EXTRACT_DIR, 'tables/English');
const extractCacheDir = join(EXTRACT_DIR, '.cache');
const configPath = join(EXTRACT_DIR, 'config.json');

const { exportTables, pruneCache, readTablesRecord } = await built('@poe2-toolkit/ggpk');

const hadRecord = (await readTablesRecord(extractTablesDir)) !== null;
const previousConfig = existsSync(configPath) ? readFileSync(configPath, 'utf8') : null;

// The config goes first and comes back last: while the tables change nothing says what they are, so a run stopped in
// between is never taken for a finished extract. A run that fails puts back what the record then says, or the old config
// if the extract has no record yet.
rmSync(configPath, { force: true });

let result;

try {
  // The package decodes only what the extract lacks and keeps the tables of the other extractors; it decodes the whole
  // extract again under another table schema or version of the package (or --redecode), starts it again for another
  // patch, and a table that fails leaves it as it was.
  result = await exportTables({ patch, tables, tablesDir: extractTablesDir, cacheDir: extractCacheDir, refreshSchema, redecode });
} finally {
  const record = await readTablesRecord(extractTablesDir);
  // A record that matches no patch is the one an export stopped half way leaves: no config for it.
  const config = record === null ? previousConfig : record.patch ? JSON.stringify(record, null, 2) : null;

  if (config !== null) {
    writeFileSync(`${configPath}.tmp`, config);
    renameSync(`${configPath}.tmp`, configPath);
  }
}

// An extract from before the package kept a record holds tables no record names, which the package never removes: once
// the export has succeeded, those go, so every table of it comes from one patch, schema and decoder.
if (!hadRecord) {
  const recorded = new Set((await readTablesRecord(extractTablesDir)).tables.map(({ name }) => `${name}.json`));

  for (const file of readdirSync(extractTablesDir)) {
    if (file.endsWith('.json') && file !== '_export.json' && !recorded.has(file)) {
      rmSync(join(extractTablesDir, file));
    }
  }
}

if (result.removed.length > 0) {
  console.log(`Removed ${result.removed.length} tables no longer held.`);
}

console.log(
  result.decoded.length > 0
    ? `Decoded ${result.decoded.length} GGPK tables for patch ${patch}.`
    : `Extract already present for patch ${patch}, skipping table export.`,
);

// The bundle cache keeps a folder per patch and nothing ever empties it. A build server that only ever needs the live
// patch asks for the others to go; a developer's machine keeps them.
if (pruneCacheFlag) {
  for (const cached of await pruneCache({ cacheDir: extractCacheDir, keep: [patch] })) {
    console.log(`Pruned the bundle cache of patch ${cached}`);
  }
}

// The database of every table the patch has, for research: built after the extract, which keeps its bundle index and schema.
if (args.includes('--db')) {
  const { buildDataDb } = await import('../data-db/build.mjs');

  await buildDataDb({ extract: EXTRACT_DIR, patch, force: args.includes('--force-db') });
}

if (!bless) {
  console.log(`\n✓ Extract ready at ${EXTRACT_DIR}`);
  process.exit(0);
}

const releaseDir = blessRelease ? mkdtempSync(join(tmpdir(), 'poe2-release-')) : undefined;

if (releaseDir) {
  step('install the extractors of the last release', 'npm', [
    'install', '--prefix', releaseDir, '--no-audit', '--no-fund', ...EXTRACTORS.map((pkg) => `${pkg}@latest`),
  ], { cwd: releaseDir });
  process.on('exit', () => rmSync(releaseDir, { recursive: true, force: true }));
}

const BIN_DIR = join(releaseDir ?? REPO_ROOT, 'node_modules/.bin');

function requireBuilt(bin) {
  const path = join(BIN_DIR, bin);

  if (!existsSync(path)) {
    throw new Error(releaseDir ? `${bin} not found in the last release` : `${bin} not found - run "npm run build" first`);
  }

  return path;
}

const tablesDir = extractTablesDir;
const cacheDir = extractCacheDir;

mkdirSync(DATA_GOLDEN_DIR, { recursive: true });

function blessData(label, bin) {
  const scratch = join(DATA_GOLDEN_DIR, `.scratch-${label}`);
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
blessData('paperdoll', 'poe2-paperdoll-extract');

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

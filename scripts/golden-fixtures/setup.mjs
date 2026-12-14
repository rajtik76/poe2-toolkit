// Bootstraps the fixtures the characterization/golden suites need: a decoded GGPK extract and, with --bless, golden
// output derived from it. Everything lives outside git (.ggpk-extract/, .golden-fixtures/): the repo ships no game data.
//
//   node scripts/golden-fixtures/setup.mjs             # fetch/reuse the extract
//   node scripts/golden-fixtures/setup.mjs --bless      # + (re)generate golden fixtures
//   node scripts/golden-fixtures/setup.mjs --patch 4.5.5.1 --bless
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor   # only the tables it reads
//   node scripts/golden-fixtures/setup.mjs --tables-from @poe2-toolkit/tree-extractor,@poe2-toolkit/gem-extractor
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

const args = process.argv.slice(2);
const bless = args.includes('--bless');
const patchFlagIndex = args.indexOf('--patch');
const patchOverride = patchFlagIndex >= 0 ? args[patchFlagIndex + 1] : undefined;

const manifest = JSON.parse(readFileSync(join(SCRIPT_DIR, 'config.json'), 'utf8'));
const pinned = patchOverride || manifest.patch || 'latest';
const tablesFromIndex = args.indexOf('--tables-from');
const tablesFrom = tablesFromIndex >= 0 ? args[tablesFromIndex + 1]?.split(',') : undefined;

if (tablesFrom && bless) {
  throw new Error('--bless runs every extractor, so it needs every table: drop --tables-from');
}

// An extractor package names the tables it reads (GGPK_TABLES); decoding only those spares a build that needs a few.
const tables = tablesFrom ? await tablesOf(tablesFrom) : manifest.tables;

// "latest" (default) asks the patch server what it serves now. A literal pin 404s as soon as GGG ships an update, so it is opt-in.
const patch = pinned === 'latest' ? await livePatch() : pinned;

/** Imported only when needed: the package resolves to its dist/, which exists only after a build. */
async function livePatch() {
  let currentPatch;

  try {
    ({ currentPatch } = await import('@poe2-toolkit/patch-version'));
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') {
      throw new Error('@poe2-toolkit/patch-version is not built - run "npm run build" first', { cause: error });
    }

    throw error;
  }

  const version = await currentPatch();
  console.log(`Patch server is serving ${version}.`);

  return version;
}

/** The manifest's entries for the tables the packages read. Their dist/ must be built, like patch-version's above. */
async function tablesOf(pkgs) {
  const read = new Set();

  for (const pkg of pkgs) {
    const { GGPK_TABLES } = await import(pkg);
    const missing = GGPK_TABLES.filter((name) => !manifest.tables.some((table) => table.name === name));

    if (missing.length > 0) {
      throw new Error(`config.json lists no columns for ${missing.join(', ')}, which ${pkg} reads`);
    }

    GGPK_TABLES.forEach((name) => read.add(name));
  }

  return manifest.tables.filter((table) => read.has(table.name));
}

function step(label, command, cmdArgs, options = {}) {
  console.log(`\n▶ ${label}`);
  execFileSync(command, cmdArgs, { stdio: 'inherit', ...options });
}

function tablesReady() {
  if (!existsSync(join(EXTRACT_DIR, 'config.json'))) return false;

  const extractPatch = JSON.parse(readFileSync(join(EXTRACT_DIR, 'config.json'), 'utf8')).patch;

  return extractPatch === patch && tables.every((table) => existsSync(join(EXTRACT_DIR, `tables/English/${table.name}.json`)));
}

if (tablesReady()) {
  console.log(`Extract already present for patch ${patch}, skipping table export.`);
} else {
  mkdirSync(EXTRACT_DIR, { recursive: true });
  writeFileSync(
    join(EXTRACT_DIR, 'config.json'),
    JSON.stringify({ patch, translations: manifest.translations, files: manifest.files, tables }, null, 2),
  );
  step(`export GGPK tables for patch ${patch}`, 'node', [join(SCRIPT_DIR, 'run-pathofexile-dat.mjs')], {
    cwd: EXTRACT_DIR,
  });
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

const tablesDir = join(EXTRACT_DIR, 'tables/English');
const cacheDir = join(EXTRACT_DIR, '.cache');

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

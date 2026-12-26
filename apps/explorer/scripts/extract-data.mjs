#!/usr/bin/env node
// Writes the data the explorer serves into public/data/ (gitignored): each extractor's own output, as is, plus
// meta.json with the patch it came from. Nothing from the game is committed.
//
//   public/data/tree/  tree-extractor's CLI output: data.json, classes.json, the atlases and the centre art
//   public/data/gems/  extractGems: gems.json, gem_requirements.json, gem_scaling.json, gem_tooltip_art.json,
//                        kalguuran_support_limits.json, granted_skill_sockets.json, icons/,
//                      and report.json
//                      with the icon report the CLI only prints
//   public/data/tooltips/  extractTooltips: tooltips.json and icons/, what a tooltip is drawn with
//   public/data/runes/  extractRunes: runes.json, the augments (runes, soul cores, idols) an augment tooltip reads,
//                       stat-descriptions.json (what writes them on an item) and icons/ (their art, the art in a
//                       socket holding one, the socket textures)
//   public/data/items/  extractItems: items.json, the bases and uniques an item tooltip reads, and icons/ (the items'
//                       own and the icons of the skills they grant)
//   public/data/mods/   extractMods: mods.json, stat-descriptions.json (the bundle's descriptions),
//                       mod-ladders.json (its ladders), bones.json (its bones), the mods an item's tooltip looks up
//                       and writes, and icons/ (the icons of the skills the mods grant)
//   public/data/paperdoll/  extractPaperdoll: paperdoll.json, the equipment panel, and icons/ (its art)
//   public/data/skillpanel/  extractSkillPanel: skillpanel.json, the skills window, and icons/ (its art)
//
//   npm run data -w @poe2-toolkit/explorer
//
// It reuses the decoded GGPK tables and the bundle cache in .ggpk-extract/ (POE2_GGPK_EXTRACT overrides the path),
// so run "node scripts/golden-fixtures/setup.mjs" from the repo root first on a fresh machine, and "npm run build"
// for the extractors.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = fileURLToPath(new URL('../', import.meta.url));
const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT_DIR = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const DATA_DIR = join(APP_DIR, 'public/data');
const TREE_CLI = join(REPO_ROOT, 'node_modules/.bin/poe2-tree-extract');

function fail(message) {
  console.error(message);
  process.exit(1);
}

const configPath = join(EXTRACT_DIR, 'config.json');

if (!existsSync(configPath)) {
  fail(`No GGPK extract at ${EXTRACT_DIR}. Run "node scripts/golden-fixtures/setup.mjs" from the repo root first.`);
}

// The tables were decoded from this patch, so the bundles must come from the same one.
const { patch } = JSON.parse(readFileSync(configPath, 'utf8'));
const tablesDir = join(EXTRACT_DIR, 'tables/English');
const cacheDir = join(EXTRACT_DIR, '.cache');

if (!existsSync(TREE_CLI)) {
  fail('poe2-tree-extract not found. Run "npm run build" from the repo root first.');
}

/** An empty output folder for one sheet's data. */
function freshDir(name) {
  const dir = join(DATA_DIR, name);

  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  return dir;
}

function writeJson(dir, name, value) {
  writeFileSync(join(dir, name), `${JSON.stringify(value)}\n`);
}

/** Runs a node script in its own process, its output passed through; resolves when it exits cleanly. */
function runNode(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', args, { stdio: 'inherit' });

    child.on('error', reject);
    child.on('exit', (code, signal) =>
      code === 0 ? resolve() : reject(new Error(`node ${args[0]} exited with ${signal ?? code}`)),
    );
  });
}

// The tree runs in its own process while this one extracts the gems: both are CPU-bound, so on more than one core
// they overlap instead of queueing. Sharing the bundle cache is safe: its writes are atomic, it never deletes.
const treeDir = freshDir('tree');
// Settled to an error or null at once, so a failed tree is reported after the gems, not as an unhandled rejection.
const treeResult = runNode([TREE_CLI, '--patch', patch, '--tables', tablesDir, '--cache', cacheDir, '--out', treeDir]).then(
  () => {
    writeJson(treeDir, 'meta.json', { patch });

    return null;
  },
  (error) => error,
);

// Imported here, not on top: they resolve to dist/, and the check above says how to get it when it is missing.
const { createCdnSource } = await import('@poe2-toolkit/ggpk');
const { writeIconTree } = await import('@poe2-toolkit/ggpk/cli');
const { extractGems } = await import('@poe2-toolkit/gem-extractor');
const { extractTooltips } = await import('@poe2-toolkit/tooltip-extractor');
const { extractRunes } = await import('@poe2-toolkit/rune-extractor');
const { extractItems } = await import('@poe2-toolkit/item-extractor');
const { extractMods } = await import('@poe2-toolkit/mod-extractor');
const { extractPaperdoll } = await import('@poe2-toolkit/paperdoll-extractor');
const { extractSkillPanel } = await import('@poe2-toolkit/skillpanel-extractor');

const source = await createCdnSource({ patch, tablesDir, cacheDir });
const gemsDir = freshDir('gems');
const { data, icons } = await extractGems(source);

writeJson(gemsDir, 'gems.json', data.gems);
writeJson(gemsDir, 'gem_requirements.json', data.requirements);
writeJson(gemsDir, 'gem_scaling.json', data.scaling);
writeJson(gemsDir, 'gem_tooltip_art.json', data.tooltipArt);
writeJson(gemsDir, 'kalguuran_support_limits.json', data.kalguuranSupportLimits);
writeJson(gemsDir, 'granted_skill_sockets.json', data.grantedSkillSockets);
writeJson(gemsDir, 'report.json', icons.report);
writeJson(gemsDir, 'meta.json', { patch });
writeIconTree(join(gemsDir, 'icons'), icons.icons);

const tooltipsDir = freshDir('tooltips');
const tooltips = await extractTooltips(source);

writeJson(tooltipsDir, 'tooltips.json', tooltips.data);
writeJson(tooltipsDir, 'meta.json', { patch });
writeIconTree(join(tooltipsDir, 'icons'), tooltips.icons.icons);

// The paper doll draws an augment in its socket: its socket art, else its own icon.
const runesDir = freshDir('runes');
const runeBundle = await extractRunes(source);
const runes = runeBundle.data;

writeJson(runesDir, 'runes.json', runes);
writeJson(runesDir, 'stat-descriptions.json', runeBundle.descriptions);
writeJson(runesDir, 'meta.json', { patch });
writeIconTree(join(runesDir, 'icons'), runeBundle.icons.icons);

const itemsDir = freshDir('items');
const items = await extractItems(source);

writeJson(itemsDir, 'items.json', items.data);
writeJson(itemsDir, 'quality-types.json', items.qualityTypes);
writeJson(itemsDir, 'meta.json', { patch });
writeIconTree(join(itemsDir, 'icons'), items.icons.icons);

const modsDir = freshDir('mods');
const mods = await extractMods(source);

writeJson(modsDir, 'mods.json', mods.data);
writeJson(modsDir, 'stat-descriptions.json', mods.descriptions);
writeJson(modsDir, 'mod-ladders.json', mods.ladders);
writeJson(modsDir, 'bones.json', mods.bones);
writeJson(modsDir, 'meta.json', { patch });
writeIconTree(join(modsDir, 'icons'), mods.icons.icons);

const paperdollDir = freshDir('paperdoll');
const paperdoll = await extractPaperdoll(source);

writeJson(paperdollDir, 'paperdoll.json', paperdoll.data);
writeJson(paperdollDir, 'meta.json', { patch });
writeIconTree(join(paperdollDir, 'icons'), paperdoll.icons.icons);

const skillpanelDir = freshDir('skillpanel');
const skillpanel = await extractSkillPanel(source);

writeJson(skillpanelDir, 'skillpanel.json', skillpanel.data);
writeJson(skillpanelDir, 'meta.json', { patch });
writeIconTree(join(skillpanelDir, 'icons'), skillpanel.icons.icons);

const treeError = await treeResult;

if (treeError) {
  fail(treeError.message);
}

console.log(
  `\nPatch ${patch} written to ${DATA_DIR}: the tree, ${Object.keys(data.gems).length} gems, ` +
    `${icons.report.packed} gem icons (${icons.report.missing} missing), ` +
    `${Object.keys(tooltips.data.keywords).length} keyword popups, ${tooltips.icons.report.packed} tooltip images, ` +
    `${Object.keys(runes).length} augments, ${Object.keys(items.data).length} items ` +
    `(${items.icons.report.packed} icons, ${items.icons.report.missing} missing), ${Object.keys(mods.data).length} mods, ` +
    `the paper doll (${paperdoll.icons.report.packed} images, ${paperdoll.icons.report.missing} missing) ` +
    `and the skills window (${skillpanel.icons.report.packed} images, ${skillpanel.icons.report.missing} missing)`,
);

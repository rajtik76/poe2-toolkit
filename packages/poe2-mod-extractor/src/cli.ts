#!/usr/bin/env node
/**
 * Command-line entry: extract item-mod data from the patch CDN and write it to an
 * output directory (`mods.json`, `stat-descriptions.json`, `mod-ladders.json`, `bones.json`, and `icons/`: the
 * icons of the skills the mods grant).
 *
 *   poe2-mod-extract --patch latest --tables ./tables/English \
 *                    --cache ./.cache --out ./out/mods
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractMods } from './index.js';

const USAGE = 'poe2-mod-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, descriptions, ladders, bones, icons } = await extractMods(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'mods.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(outDir, 'stat-descriptions.json'), JSON.stringify(descriptions));
  writeFileSync(join(outDir, 'mod-ladders.json'), JSON.stringify(ladders));
  writeFileSync(join(outDir, 'bones.json'), JSON.stringify(bones, null, 2));
  // A CDN source decodes images: the bundle has them.
  writeIconTree(join(outDir, 'icons'), icons!.icons);

  const statLines = Object.values(data).reduce((sum, mod) => sum + mod.stats.length, 0);
  process.stdout.write(
    `mods: ${Object.keys(data).length} (${statLines} stat lines, ${descriptions.blocks.length} description blocks)\n` +
      `icons: ${icons!.report.packed} packed (${icons!.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

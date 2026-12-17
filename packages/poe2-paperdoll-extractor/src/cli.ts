#!/usr/bin/env node
/**
 * Command-line entry: extract the paper doll from the patch CDN and write it to an output directory (`paperdoll.json`
 * and the art's PNG tree under `icons/`).
 *
 *   poe2-paperdoll-extract --patch latest --tables ./tables/English \
 *                          --cache ./.cache --out ./out/paperdoll
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractPaperdoll } from './index.js';

const USAGE = 'poe2-paperdoll-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons } = await extractPaperdoll(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'paperdoll.json'), JSON.stringify(data, null, 2));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  process.stdout.write(
    `paper doll: ${data.slots.length} slots, ${data.pieces.length} frames, ${data.weaponSetTabs.length} weapon set tabs\n` +
      `icons: ${icons.report.packed} packed (${icons.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

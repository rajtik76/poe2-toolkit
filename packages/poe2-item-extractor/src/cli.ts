#!/usr/bin/env node
/**
 * Command-line entry: extract item data + icons from the patch CDN and write
 * them to an output directory (`items.json`, the list of uniques `uniques.json` and the icon PNG tree under `icons/`).
 *
 *   poe2-item-extract --patch latest --tables ./tables/English \
 *                     --cache ./.cache --out ./out/items
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractItems, uniqueList } from './index.js';

const USAGE = 'poe2-item-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons } = await extractItems(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'items.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(outDir, 'uniques.json'), JSON.stringify(uniqueList(data), null, 2));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  process.stdout.write(
    `items: ${Object.keys(data).length}\n` +
      `icons: ${icons.report.packed} packed (${icons.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

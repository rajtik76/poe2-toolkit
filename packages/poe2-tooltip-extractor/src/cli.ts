#!/usr/bin/env node
/**
 * Command-line entry: extract the tooltip data and art from the patch CDN and write them to an output directory
 * (`tooltips.json` and the PNG tree under `icons/`).
 *
 *   poe2-tooltip-extract --patch latest --tables ./tables/English \
 *                        --cache ./.cache --out ./out/tooltips
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractTooltips } from './index.js';

const USAGE = 'poe2-tooltip-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons } = await extractTooltips(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'tooltips.json'), JSON.stringify(data, null, 2));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  process.stdout.write(
    `colours: ${Object.keys(data.colours).length}\n` +
      `keywords: ${Object.keys(data.keywords).length}\n` +
      `anointment items: ${Object.keys(data.anointments).length}\n` +
      `icons: ${icons.report.packed} packed (${icons.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

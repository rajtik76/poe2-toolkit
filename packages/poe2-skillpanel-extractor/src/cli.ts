#!/usr/bin/env node
/**
 * Command-line entry: extract the skills window from the patch CDN and write it to an output directory (`skillpanel.json`
 * and the art's PNG tree under `icons/`).
 *
 *   poe2-skillpanel-extract --patch latest --tables ./tables/English \
 *                           --cache ./.cache --out ./out/skillpanel
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractSkillPanel } from './index.js';

const USAGE = 'poe2-skillpanel-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons } = await extractSkillPanel(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'skillpanel.json'), JSON.stringify(data, null, 2));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  process.stdout.write(
    `skills window: ${data.width} x ${data.height}\n` +
      `icons: ${icons.report.packed} packed (${icons.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

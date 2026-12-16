#!/usr/bin/env node
/**
 * Command-line entry: extract rune / soul-core data + icons from the patch CDN
 * and write them to an output directory (`runes.json`, `stat-descriptions.json` and the
 * icon PNG tree under `icons/`).
 *
 *   poe2-rune-extract --patch latest --tables ./tables/English \
 *                     --cache ./.cache --out ./out/runes
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractRunes } from './index.js';

const USAGE = 'poe2-rune-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons, descriptions } = await extractRunes(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'runes.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(outDir, 'stat-descriptions.json'), JSON.stringify(descriptions));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  const effectLines = Object.values(data).reduce((sum, rune) => sum + rune.effects.length, 0);
  process.stdout.write(
    `runes: ${Object.keys(data).length} (${effectLines} effect lines)\n` +
      `icons: ${icons.report.packed} packed (${icons.report.missing} missing)\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

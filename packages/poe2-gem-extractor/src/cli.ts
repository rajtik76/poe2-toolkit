#!/usr/bin/env node
/**
 * Command-line entry: extract gem data + icons from the patch CDN and write them
 * to an output directory (`gems.json`, `gem_requirements.json`,
 * `gem_scaling.json`, `gem_tooltip_art.json`, `kalguuran_support_limits.json`, `granted_skill_sockets.json`, and the icon PNG tree
 * under `icons/`).
 *
 *   poe2-gem-extract --patch latest --tables ./tables/English \
 *                    --cache ./.cache --out ./out/gems
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { iconsSummary, resolveExtractorArgs, runCli, writeIconTree } from '@poe2-toolkit/ggpk/cli';

import { extractGems } from './index.js';

const USAGE = 'poe2-gem-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, icons } = await extractGems(source);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'gems.json'), JSON.stringify(data.gems, null, 2));
  writeFileSync(join(outDir, 'gem_requirements.json'), JSON.stringify(data.requirements, null, 2));
  writeFileSync(join(outDir, 'gem_scaling.json'), JSON.stringify(data.scaling, null, 2));
  writeFileSync(join(outDir, 'gem_tooltip_art.json'), JSON.stringify(data.tooltipArt, null, 2));
  writeFileSync(join(outDir, 'kalguuran_support_limits.json'), JSON.stringify(data.kalguuranSupportLimits, null, 2));
  writeFileSync(join(outDir, 'granted_skill_sockets.json'), JSON.stringify(data.grantedSkillSockets, null, 2));
  writeIconTree(join(outDir, 'icons'), icons.icons);

  process.stdout.write(
    `gems: ${Object.keys(data.gems).length} (${Object.keys(data.requirements).length} with level curves, ${Object.keys(data.scaling).length} with tooltip scaling)\n` +
      `${iconsSummary(icons.report)}\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

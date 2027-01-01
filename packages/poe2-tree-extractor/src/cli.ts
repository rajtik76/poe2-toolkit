#!/usr/bin/env node
/**
 * Extracts the passive tree from the patch CDN into PNG + JSON (data.json, sprite atlases, centre art). Converting to WebP is left to the consumer.
 *
 *   poe2-tree-extract --patch latest --tables ./tables/English --cache ./.cache --out ./out/tree
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { resolveExtractorArgs, runCli } from '@poe2-toolkit/ggpk/cli';

import { extractTree } from './index.js';

const USAGE = 'poe2-tree-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, graphics, centre, classes, ascendancySkills, atlasTree } = await extractTree(source);

  const assetsDir = join(outDir, 'assets');
  const centreDir = join(outDir, 'centre');
  mkdirSync(assetsDir, { recursive: true });
  mkdirSync(centreDir, { recursive: true });

  writeFileSync(join(outDir, 'data.json'), JSON.stringify(data));
  writeFileSync(join(outDir, 'classes.json'), JSON.stringify(classes));
  writeFileSync(join(outDir, 'ascendancy-skills.json'), JSON.stringify(ascendancySkills));
  writeFileSync(join(outDir, 'quest-rewards.json'), JSON.stringify(data.questRewards));

  writeFileSync(join(outDir, 'atlas-tree.json'), JSON.stringify(atlasTree));

  for (const [name, atlas] of Object.entries(graphics.atlases)) {
    writeFileSync(join(assetsDir, `${name}.png`), atlas.png);
    writeFileSync(join(assetsDir, `${name}.json`), JSON.stringify({ frames: atlas.frames }));
  }

  for (const [name, png] of Object.entries(centre)) {
    writeFileSync(join(centreDir, `${name}.png`), png);
  }

  const { skills, masteryEffects, jewelRadii, questRewards } = graphics.report;
  process.stdout.write(
    `tree: ${Object.keys(data.nodes).length} nodes, ${data.classes.length} classes (${classes.length} playable), ${data.questRewards.length} quest rewards\n` +
      `atlas tree: ${Object.keys(atlasTree.nodes).length} nodes in ${atlasTree.atlasTrees.length} trees\n` +
      `atlases: ${skills.packed} icons (${skills.missing} missing), ` +
      `${masteryEffects.packed} mastery effects, ${jewelRadii.packed} jewel circle sprites (${jewelRadii.missing} missing), ` +
      `${questRewards.packed} quest reward sprites (${questRewards.missing} missing)\n` +
      `centre: ${Object.keys(centre).length} images\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

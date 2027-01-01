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
import type { AtlasTreeGraphics, PackedAtlas, TreeAtlases } from './index.js';

const USAGE = 'poe2-tree-extract --patch <version|latest> --tables <dir> --cache <dir> --out <dir>';

/** Each atlas as `<name>.png` and its frame map as `<name>.json`. */
function writeAtlases(dir: string, atlases: TreeAtlases | AtlasTreeGraphics['atlases']): void {
  for (const [name, atlas] of Object.entries(atlases) as [string, PackedAtlas][]) {
    writeFileSync(join(dir, `${name}.png`), atlas.png);
    writeFileSync(join(dir, `${name}.json`), JSON.stringify({ frames: atlas.frames }));
  }
}

async function main(): Promise<void> {
  const { patch, tablesDir, cacheDir, outDir } = await resolveExtractorArgs(process.argv.slice(2), USAGE);

  const source = await createCdnSource({ patch, cacheDir, tablesDir });
  const { data, graphics, centre, classes, ascendancySkills, atlasTree, atlasTreeGraphics } = await extractTree(source);

  const assetsDir = join(outDir, 'assets');
  const centreDir = join(outDir, 'centre');
  mkdirSync(assetsDir, { recursive: true });
  mkdirSync(centreDir, { recursive: true });

  writeFileSync(join(outDir, 'data.json'), JSON.stringify(data));
  writeFileSync(join(outDir, 'classes.json'), JSON.stringify(classes));
  writeFileSync(join(outDir, 'ascendancy-skills.json'), JSON.stringify(ascendancySkills));
  writeFileSync(join(outDir, 'quest-rewards.json'), JSON.stringify(data.questRewards));

  writeAtlases(assetsDir, graphics.atlases);

  const atlasTreeDir = join(outDir, 'atlas-tree');
  const backgroundsDir = join(atlasTreeDir, 'backgrounds');
  mkdirSync(backgroundsDir, { recursive: true });
  writeFileSync(join(atlasTreeDir, 'data.json'), JSON.stringify(atlasTree));
  writeAtlases(atlasTreeDir, atlasTreeGraphics.atlases);

  for (const [name, png] of Object.entries(atlasTreeGraphics.backgrounds)) {
    writeFileSync(join(backgroundsDir, `${name}.png`), png);
  }

  for (const [name, png] of Object.entries(centre)) {
    writeFileSync(join(centreDir, `${name}.png`), png);
  }

  const { skills, masteryEffects, jewelRadii, questRewards } = graphics.report;
  process.stdout.write(
    `tree: ${Object.keys(data.nodes).length} nodes, ${data.classes.length} classes (${classes.length} playable), ${data.questRewards.length} quest rewards\n` +
      `atlas tree: ${Object.keys(atlasTree.nodes).length} nodes in ${atlasTree.atlasTrees.length} trees, ${atlasTreeGraphics.report.skills.packed} icons (${atlasTreeGraphics.report.skills.missing} missing)\n` +
      `atlases: ${skills.packed} icons (${skills.missing} missing), ` +
      `${masteryEffects.packed} mastery effects, ${jewelRadii.packed} jewel circle sprites (${jewelRadii.missing} missing), ` +
      `${questRewards.packed} quest reward sprites (${questRewards.missing} missing)\n` +
      `centre: ${Object.keys(centre).length} images\n` +
      `written to ${outDir}\n`,
  );
}

runCli(main);

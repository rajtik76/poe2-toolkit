/** The Atlas tree of the extracted patch against the game: the values below were read off its screen on patch 1.0.1.2.3. */

import { createCdnSource } from '@poe2-toolkit/ggpk';
import type { CdnSource } from '@poe2-toolkit/ggpk';
import { atlasPoints, toggleAtlasNode } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildAtlasTree } from '../../src/buildAtlasTree';
import type { AtlasNode, AtlasTreeExport } from '../../src/buildAtlasTree';
import { buildAtlasTreeGraphics } from '../../src/buildAtlasTreeGraphics';
import { CACHE_DIR, PATCH, TABLES_DIR, inputsAvailable } from '../pipeline';

describe.skipIf(!inputsAvailable())('buildAtlasTree on the extract', () => {
  let source: CdnSource;
  let tree: AtlasTreeExport;
  const named = (name: string): AtlasNode => Object.values(tree.nodes).find((node) => node.name === name)!;
  const optionsOf = (name: string): string[][] => named(name).variantEffects!.map(({ stats }) => stats);

  beforeAll(async () => {
    source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    tree = await buildAtlasTree(source);
  }, 120_000);

  it('has all its art, each background square', async () => {
    const { report, backgrounds, atlases } = await buildAtlasTreeGraphics(source, tree);
    const sizes = Object.entries(backgrounds).map(([id, png]) => [id, png.readUInt32BE(16), png.readUInt32BE(20)]);

    expect(report.skills.missing).toBe(0);
    expect(sizes).toEqual([['Atlas', 3800, 3800], ...['Breach', 'Expedition', 'Delirium', 'Ritual', 'Abyss', 'Incursion'].map((id) => [id, 600, 600]), ['tile', 1200, 1200]]);
    expect(atlases.frame.frames['atlasRoot:Atlas']!.frame).toMatchObject({ w: 121, h: 122 });
    expect(Object.keys(atlases.lines.frames)).toHaveLength(20);
    expect(Object.keys(atlases.ui.frames).filter((key) => key.startsWith('atlasOption:'))).toHaveLength(8);
  }, 60_000);

  it('has the seven trees in the order of the game\'s panel, with its points', () => {
    expect(tree.atlasTrees.map(({ id, maxPoints }) => [id, maxPoints])).toEqual([
      ['Atlas', 75], ['Breach', 32], ['Expedition', 24], ['Delirium', 31], ['Ritual', 36], ['Abyss', 35], ['Incursion', 36],
    ]);
  });

  it('words the nodes as their tooltips', () => {
    expect(named("Patriarch's Power").statsMarkup).toEqual([
      expect.stringMatching(/^3% increased effect of Explicit Modifiers on your \[.*Waystones\] for each \[.*Tablet\] affecting Map area$/),
      '2% increased Rarity of Items Dropped by Monsters per Explicit Modifier on the Map',
      expect.stringMatching(/^18% increased \[.*Rarity\] of Items Dropped by Unique Monsters$/),
      expect.stringMatching(/^\[.*Unique\] Monsters have 20% increased chance to drop \[.*Exceptional Items\] in your Maps$/),
    ]);
    expect(named('Exquisite Design').stats).toEqual(['The Genesis Tree has 5 extra passive points for the Amulet Womb']);
    expect(named('Logbook Chance').stats).toEqual(['5% increased Quantity of Expedition Logbooks dropped by Runic Monsters']);
    expect(named('Bloodrite Vestments').stats).toEqual(["Atziri's Vault will drop a Sacrificial Regalia"]);
    expect(named('Is this about me... or you?').stats).toEqual([
      'Simulacrum Splinters can drop from Delirium Monsters in level 75+ Map Areas',
      'Megalomaniac Jewels found have a 10% chance to allocate 3 notable passive skills',
    ]);
  });

  it('words the options as their tooltips', () => {
    expect(named('Lord of the Pit').stats).toEqual(['Manipulate Abyss Pits throughout Areas']);
    expect(optionsOf('Lord of the Pit')).toEqual([
      ['Abyss Pits are scattered throughout Areas with Abysses'],
      ['Abyssal Monsters have 10% increased Effectiveness for each closed Pit, up to 100%'],
      ['Abysses have a 20% chance to contain an additional Abyss'],
    ]);
    expect(optionsOf("Craftsman's Creed")).toEqual([['Strength'], ['Dexterity'], ['Intelligence'], ['No additional Prefix Modifiers']]);
  });

  it('gives a line to everything that has stats', () => {
    const silent = [...Object.values(tree.nodes), ...Object.values(tree.skillOverrides)]
      .filter(({ statIds, stats }) => statIds !== undefined && (stats as string[]).length === 0);

    expect(silent).toEqual([]);
  });

  it('can be allocated whole by tree-core, each tree for its points', () => {
    const data = normalizeGggTree(tree as unknown as GggTreeJson, PATCH);
    const roots = new Set(tree.atlasTrees.map(({ root }) => root));
    let allocation: AtlasAllocation = { allocated: [] };

    for (const { skill } of Object.values(tree.nodes)) {
      if (!roots.has(skill) && !allocation.allocated.includes(skill)) {
        allocation = toggleAtlasNode(data, allocation, skill);
      }
    }

    expect(atlasPoints(data, allocation).map(({ id, used, max }) => [id, used, max])).toEqual(tree.atlasTrees.map(({ id, maxPoints }) => [id, maxPoints, maxPoints]));
  });
});

/** The rules of `buildAtlasTree` on a hand-built source: two small trees in one graph, so they run without a GGPK extract. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { describe, expect, it } from 'vitest';

import { buildAtlasTree } from '../../src/buildAtlasTree';
import { PsgWriter } from './psgWriter';

const LINE = 2147483647;

/** Group 0 is the general tree: its root (1), a node with a choice (2), a free node (3). Group 1 is Breach: its root (10) and a notable (11). */
function graph(): Uint8Array {
  const w = new PsgWriter();
  w.u8(3).u8(1).u8(2).u8(1).u8(12); // version, graphType, 2 orbit rings: 1 and 12 slots
  w.u32(2).u32(1).u32(0).u32(10).u32(0); // the two roots
  w.u32(2);

  w.f32(0).f32(0).u32(0).u32(0).u8(0).u32(3);
  w.u32(1).u32(0).u32(0).u32(1).u32(2).i32(LINE);
  w.u32(2).u32(1).u32(0).u32(1).u32(3).i32(0);
  w.u32(3).u32(1).u32(3).u32(0);

  w.f32(1000).f32(100).u32(0).u32(0).u8(0).u32(2);
  w.u32(10).u32(0).u32(0).u32(1).u32(11).i32(LINE);
  w.u32(11).u32(1).u32(3).u32(0);

  return w.build();
}

const describeStat = (stat: string, line: string): string => ['description', `\t1 ${stat}`, '\t1', `\t\t# "${line}"`].join('\n');

const FILES: Record<string, Uint8Array | string> = {
  'metadata/atlasskillgraphs/atlasskillgraph.psg': graph(),
  'data/statdescriptions/stat_descriptions.csd': describeStat('pack_size', '{0}% increased Pack Size'),
  'data/statdescriptions/map_stat_descriptions.csd': describeStat('map_rarity', '{0}% increased Rarity'),
  'data/statdescriptions/atlas_stat_descriptions.csd': [
    describeStat('map_box', '{0}% increased Quantity from [Strongbox|Strongboxes]'),
    describeStat('map_box_strength', 'Strongboxes can require Strength'),
  ].join('\n'),
  'data/statdescriptions/atlas_variant_stat_descriptions.csd': ['no_description map_box', describeStat('map_box_strength', '[Strength]')].join('\n'),
};

const passive = (row: TableRow): TableRow => ({
  Name: '', Icon_DDSFile: '', Stats: [], AtlasSubTree: null, IsRootOfAtlasTree: false, IsFree: false, VariantType: null, Requirement: null, ...row,
});

const PASSIVES: TableRow[] = [
  passive({ Id: 'AtlasGenericStart', PassiveSkillGraphId: 1, IsRootOfAtlasTree: true }),
  passive({ Id: 'Creed', PassiveSkillGraphId: 2, Name: "Craftsman's Creed", Icon_DDSFile: 'Art/Box.dds', IsKeystone: true, Stats: [2], Stat1Value: 20, VariantType: 5 }),
  passive({ Id: 'Free', PassiveSkillGraphId: 3, Name: 'Distant Origins', IsFree: true, Requirement: 1 }),
  passive({ Id: 'AtlasBreachStart', PassiveSkillGraphId: 10, AtlasSubTree: 0, IsRootOfAtlasTree: true }),
  passive({ Id: 'BreachNotable', PassiveSkillGraphId: 11, Name: 'Swelling Hives', AtlasSubTree: 0, IsNotable: true, Stats: [0, 1], Stat1Value: 30, Stat2Value: 5 }),
  // The options, which the graph does not place.
  passive({ Id: 'CreedA', PassiveSkillGraphId: 20, Name: 'Creed: Strength of Arm', Icon_DDSFile: 'Art/A.dds', Stats: [3, 2], Stat1Value: 1, Stat2Value: 20 }),
  passive({ Id: 'CreedB', PassiveSkillGraphId: 21, Name: 'Creed: Nothing', Icon_DDSFile: 'Art/B.dds', FlavourText: 'One\r\nTwo' }),
];

const TABLES: Record<string, TableRow[]> = {
  PassiveSkillTrees: [{ Id: 'Default', PassiveSkillGraph: 'Metadata/PassiveSkillGraph' }, { Id: 'Atlas', PassiveSkillGraph: 'Metadata/AtlasSkillGraphs/AtlasSkillGraph' }],
  AtlasPassiveSkillSubTrees: [{ Id: 'Breach', UI_Image: 'Art/Root', UI_Background: 'Art/BG', IllustrationX: 0, IllustrationY: -710, CounterX: 0, CounterY: 250 }],
  PassiveSkillTreeNodeFrameArt: [{ Id: 'AtlasSmall', Normal: 'Art/Frame' }, { Id: 'AtlasStart', Normal: 'Art/GeneralRoot' }],
  PassiveSkills: PASSIVES,
  PassiveSkillVariants: [{ Type: 5, Variant: 5 }, { Type: 5, Variant: 6 }, { Type: 5, Variant: null }, { Type: 6, Variant: 4 }],
  ClientStrings: [{ Text: 'Other' }, { Text: 'Requires entering The Ezomyte Megaliths.' }],
  Stats: [{ Id: 'pack_size' }, { Id: 'map_rarity' }, { Id: 'map_box' }, { Id: 'map_box_strength' }],
};

function source(tables: Record<string, TableRow[]> = {}): GgpkSource {
  const all = { ...TABLES, ...tables };

  return {
    table: async (name: string) => all[name]!,
    file: async (path: string) => {
      const file = FILES[path];

      return typeof file === 'string' ? new Uint8Array(Buffer.from(file, 'utf16le')) : file ?? null;
    },
  } as unknown as GgpkSource;
}

/** {@link PASSIVES} with the row `id` changed. */
const changed = (id: string, change: TableRow): TableRow[] => PASSIVES.map((row) => (row['Id'] === id ? { ...row, ...change } : row));

describe('buildAtlasTree', () => {
  it('lists the general tree first, then the mechanics\', each with its root, points and art', async () => {
    const { tree, atlasTrees } = await buildAtlasTree(source());

    expect(tree).toBe('Atlas');
    expect(atlasTrees).toEqual([
      // The free node costs no point.
      {
        id: 'Atlas',
        root: 1,
        maxPoints: 1,
        art: {
          root: 'Art/GeneralRoot',
          background: 'Art/2DArt/UIImages/InGame/AtlasScreen/PrecursorTheme/AtlasMainTreeBG2',
          backgroundSize: 5985,
          backgroundOffset: { x: 0, y: -2364 },
          counterOffset: { x: 0, y: 230 },
        },
      },
      {
        id: 'Breach',
        root: 10,
        maxPoints: 1,
        art: { root: 'Art/Root', background: 'Art/BG', backgroundSize: 2700, backgroundOffset: { x: 0, y: -710 }, counterOffset: { x: 0, y: 250 } },
      },
    ]);
  });

  it('gives a node its tree, place, links and lines, worded by the whole chain of description files', async () => {
    const { nodes, edges, groups, roots } = await buildAtlasTree(source());

    expect(nodes[11]).toEqual({
      skill: 11, name: 'Swelling Hives', icon: '', stats: ['30% increased Pack Size', '5% increased Rarity'],
      statIds: ['pack_size', 'map_rarity'], statValues: [30, 5],
      group: 1, orbit: 1, orbitIndex: 3, x: 1082, y: 100, out: [10], in: [], stringId: 'BreachNotable', isNotable: true, atlasTree: 'Breach',
    });
    expect(nodes[3]).toMatchObject({ isFreeAllocate: true, atlasTree: 'Atlas', requirement: 'Requires entering The Ezomyte Megaliths.' });
    expect(nodes[2]).not.toHaveProperty('requirement');
    expect(edges).toEqual([{ from: 2, to: 3, orbit: 0, orbitX: 0, orbitY: 0 }]);
    expect(Object.keys(groups)).toEqual(['0', '1']);
    expect(roots).toEqual([{ id: 1, curvature: 0 }, { id: 10, curvature: 0 }]);
  });

  it('lists the options of a node in the game\'s order, in the shorter words of their own file', async () => {
    const { nodes, skillOverrides } = await buildAtlasTree(source());

    expect(nodes[2]).toMatchObject({ isKeystone: true, isMultipleChoiceVariant: true, statsMarkup: ['20% increased Quantity from [Strongbox|Strongboxes]'] });
    expect(nodes[2]!.variantEffects).toEqual([
      { effect: 20, stats: ['Strength'], statsMarkup: ['[Strength]'], statIds: ['map_box_strength', 'map_box'], statValues: [1, 20] },
      { effect: 21, stats: [] },
    ]);
    expect(skillOverrides[20]).toMatchObject({ id: 'CreedA', skill: 20, name: 'Creed: Strength of Arm', icon: 'Art/A.dds', stats: ['Strength'] });
    expect(skillOverrides[21]).toMatchObject({ flavourText: 'One\nTwo' });
  });

  it('is read by tree-core as the character tree is', async () => {
    const tree = normalizeGggTree((await buildAtlasTree(source())) as unknown as GggTreeJson, 'Atlas');

    expect(tree.classes).toEqual([]);
    expect(tree.nodes[2]!.options!.map(({ id, name }) => [id, name])).toEqual([[20, 'Creed: Strength of Arm'], [21, 'Creed: Nothing']]);
    expect(tree.bounds).toEqual({ minX: 0, minY: -82, maxX: 1082, maxY: 100 });
  });

  it('fails when the data is not what it knows', async () => {
    await expect(buildAtlasTree(source({ PassiveSkillTrees: [] }))).rejects.toThrow('PassiveSkillTrees has no "Atlas" row');
    await expect(buildAtlasTree(source({ PassiveSkillTreeNodeFrameArt: [] }))).rejects.toThrow('has no "AtlasStart" row');
    await expect(buildAtlasTree(source({ PassiveSkills: changed('BreachNotable', { PassiveSkillGraphId: 99 }) }))).rejects.toThrow('no row for node 11');
    await expect(buildAtlasTree(source({ PassiveSkills: changed('AtlasBreachStart', { IsRootOfAtlasTree: false }) }))).rejects.toThrow('"Breach" has 0 roots');
  });
});

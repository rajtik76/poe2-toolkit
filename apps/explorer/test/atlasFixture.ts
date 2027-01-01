import type { AtlasTree } from '@poe2-toolkit/tree-core';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';

const art: AtlasTree['art'] = { root: 'Art/Root', background: 'Art/BG', backgroundSize: 2700, backgroundOffset: { x: 0, y: -700 }, counterOffset: { x: 0, y: 250 } };

/**
 * tree-extractor's atlas-tree/data.json, small. The general tree: root 1 - Rarity 2 - Craftsman's Creed 3 (a choice) -
 * Distant Origins 4 (free). Breach: root 10 - Swelling Hives 11, with a requirement.
 */
export function atlasJson(): GggTreeJson & { atlasTrees: AtlasTree[] } {
  return {
    classes: [],
    groups: { 0: { x: 0, y: 0 } },
    nodes: {
      1: { skill: 1, group: 0, x: 0, y: 0, out: [2], name: '', icon: '', stats: [], atlasTree: 'Atlas' },
      2: { skill: 2, group: 0, x: 0, y: -300, out: [3], name: 'Rarity', icon: 'Art/r.dds', stats: ['5% increased Rarity'], statIds: ['map_rarity'], statValues: [5], atlasTree: 'Atlas' },
      3: {
        skill: 3, group: 0, x: 300, y: -600, out: [4], name: "Craftsman's Creed", icon: 'Art/c.dds', stats: ['20% increased Quantity'], isKeystone: true,
        isMultipleChoiceVariant: true, variantEffects: [{ effect: 30 }, { effect: 31 }], atlasTree: 'Atlas',
      },
      4: { skill: 4, group: 0, x: 500, y: -600, name: 'Distant Origins', icon: 'Art/f.dds', stats: [], isFreeAllocate: true, atlasTree: 'Atlas' },
      10: { skill: 10, group: 0, x: 5000, y: 0, out: [11], name: '', icon: '', stats: [], atlasTree: 'Breach' },
      11: { skill: 11, group: 0, x: 5000, y: -300, name: 'Swelling Hives', icon: 'Art/h.dds', stats: ['More Hives'], isNotable: true, atlasTree: 'Breach', requirement: 'Requires revealing a Breach Stronghold' },
    },
    skillOverrides: {
      30: { skill: 30, name: 'Creed: Arm', icon: 'Art/a.dds', stats: ['Strength'] },
      31: { skill: 31, name: 'Creed: Hand', icon: 'Art/b.dds', stats: ['Dexterity'] },
    },
    atlasTrees: [{ id: 'Atlas', root: 1, maxPoints: 2, art }, { id: 'Breach', root: 10, maxPoints: 1, art }],
    min_x: 0, min_y: 0, max_x: 0, max_y: 0,
  };
}

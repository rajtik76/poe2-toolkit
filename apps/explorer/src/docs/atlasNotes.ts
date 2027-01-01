import type { HowItWorks } from './howItWorks';

/** What the Docs tab of the Atlas sheet says, in the order of the packages. */
export const ATLAS_HOW_IT_WORKS: readonly HowItWorks[] = [
  {
    text: "The Atlas has a passive tree of its own: seven trees in one graph file, which no edge joins. tree-extractor exports it in the shape of the character's tree, each node with the tree it is on. atlasTrees lists the trees in the order of the game's panel, each with its root, the most points it takes and its art. A requirement is what the game's data says of a node; whether the game refuses the node without it is not known.",
    pkg: 'poe2-tree-extractor',
    readme: 'atlastree-the-atlas-tree-atlastreeexport',
    source: 'buildAtlasTree.ts',
    also: [{ label: 'where the data lives', path: 'packages/poe2-tree-extractor/DATA.md#the-atlas-tree' }],
  },
  {
    text: "One allocation holds all seven trees. A click changes the tree its node is on: toggleAtlasNode allocates the shortest path from the root, or removes the node with what is then cut off. atlasOutcome says the same before the click, chooseAtlasOption picks the option of a node with a choice, atlasPoints counts each tree. Inside a tree the rules are the character tree's; they were not checked on the Atlas in the game yet.",
    pkg: 'poe2-tree-core',
    readme: 'the-atlas-tree',
    source: 'passives/atlas.ts',
  },
  {
    text: "buildAtlasScene places one tree, as the game shows one at a time: its nodes and lines, and in scene.atlas its background and points counter. tree-react's TreeView draws the scene as it draws the character's, but the lines by the game's art, and over an allocated node with a choice the number of its option. The sizes of the icons, the counter's letters and the dimming of unallocated nodes were measured on the game's screen.",
    pkg: 'poe2-tree-scene',
    readme: 'the-atlas-tree',
    source: 'scene/buildAtlasScene.ts',
    also: [{ label: 'the drawing', path: 'packages/poe2-tree-react/README.md#the-atlas-tree' }],
  },
];

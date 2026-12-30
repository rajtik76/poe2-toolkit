/**
 * The short "How it works" notes the detail panel shows, one per kind of object. Each is a few sentences and points to
 * the README section that explains it in full and to the source file that computes it, so the depth stays in one
 * place: the toolkit's own docs.
 */

import type { NodeKind } from '@poe2-toolkit/tree-core';
import { TOOLKIT_REPO } from '../shell/links';

export interface HowItWorks {
  text: string;
  /** The package the note is about, by its folder under packages/; tree-core when absent. */
  pkg?: string;
  /** The README section, by its anchor in the package's README. */
  readme: string;
  /** The file under the package's src/ that computes it. */
  source: string;
  /** Further reading elsewhere in the repo: a path from its root, with an anchor if any. */
  also?: readonly { label: string; path: string }[];
}

const TREE_CORE = 'poe2-tree-core';
const TREE_SCENE = 'poe2-tree-scene';

export function readmeUrl(note: HowItWorks): string {
  return `${TOOLKIT_REPO}/tree/main/packages/${note.pkg ?? TREE_CORE}#${note.readme}`;
}

export function sourceUrl(note: HowItWorks): string {
  return `${TOOLKIT_REPO}/blob/main/packages/${note.pkg ?? TREE_CORE}/src/${note.source}`;
}

/** A further-reading link's page on GitHub. */
export function repoUrl(path: string): string {
  return `${TOOLKIT_REPO}/blob/main/${path}`;
}

/** The passives quests grant, on the ring around the ascendancy. */
export const QUEST_REWARDS_HOW_IT_WORKS: HowItWorks = {
  text: "Passives a quest grants, on the ring around the ascendancy. Nothing connects to them and they cost no point, so they are no nodes: the export has them in questRewards, questPassives says which a build has and with which choice, and toggleQuestReward takes one or gives it back. A choice names its reward in choiceOf; the reward has no lines of its own. The game hides what a character has not found; the toolkit shows all, since a build does not say what that is. scene.questRewards places them with the icon, frame and number the game draws, in sizes measured on its screenshots.",
  pkg: TREE_CORE,
  readme: 'quest-rewards',
  source: 'passives/questRewards.ts',
  also: [
    { label: 'the export', path: 'packages/poe2-tree-extractor/README.md#quest-rewards' },
    { label: 'DATA.md', path: 'packages/poe2-tree-extractor/DATA.md#quest-rewards' },
  ],
};

/** What the tree gives, by stat. */
export const TREE_STATS_HOW_IT_WORKS: HowItWorks = {
  text: "tree-extractor gives each passive's stats by id with what each is worth (statIds, statValues). treeStats lists those of the allocated passives as the build shows them (a class's override, an attribute or a variant pick), of the taken quest rewards and of the jewels it is handed, with one weapon set held, each value with its source. A total is their sum by stat id, not a character's final value. characterAttributes knows which stats give and raise Strength, Dexterity and Intelligence, and gives back in notApplied those it does not count. characterResistances makes the four resistances of the same stats, held at their maximum and uncapped, with the penalty of the area the character is in.",
  pkg: TREE_CORE,
  readme: 'what-the-tree-gives-its-stats',
  source: 'passives/treeStats.ts',
  also: [{ label: 'the attributes', path: 'packages/poe2-paperdoll-core/README.md#strength-dexterity-and-intelligence' }, { label: 'the resistances', path: 'packages/poe2-paperdoll-core/README.md#fire-cold-lightning-and-chaos-resistance' }],
};

const NODE_KINDS: Record<NodeKind, HowItWorks> = {
  normal: {
    text: 'A plain passive. Its position is baked into the data; buildScene reads it and sizes the node from its kind.',
    readme: 'node-kinds',
    source: 'passives/nodeKind.ts',
  },
  notable: {
    text: "A notable passive: a larger frame, and often a background pattern in scene.masteryEffects that lights up once a node next to it is allocated. One that grants a skill (most of an ascendancy's) names its gem in grantedSkill, by gem-extractor's key.",
    readme: 'node-kinds',
    source: 'passives/nodeKind.ts',
  },
  keystone: {
    text: 'A keystone: the largest frame. Nothing else sets it apart in the geometry.',
    readme: 'node-kinds',
    source: 'passives/nodeKind.ts',
  },
  mastery: {
    text: 'Not drawn as a node: only its background pattern, lit once any node linked to it is allocated. Its edges are dropped.',
    pkg: TREE_SCENE,
    readme: 'what-gets-filtered-out',
    source: 'scene/buildScene.ts',
  },
  jewel: {
    text: "A jewel socket. A socketed jewel comes with the build (allocation.jewels) and its effect on other nodes is not applied; equipmentOptions counts a keystone it gives (Flesh Crucible's Giant's Blood). jewelSocketProblem says which jewel a socket takes: no unique in a Sinister one, a Ruby, Emerald, Sapphire or Diamond alone in the Lich's Crystalline Phylactery, by the game's own texts. jewelRadius reads the circle it draws off its base and lines; buildScene places it in scene.jewelRadii with the nodes inside, and tree-react draws it and rings those nodes while the socket is hovered or passed as activeJewel.",
    readme: 'the-circle-a-jewel-draws',
    source: 'passives/jewelRadius.ts',
  },
  attribute: {
    text: "A generic +attribute node. What it shows depends on the build's pick: Str, Dex or Int (allocation.attributeChoices), or an option a passive opens, as the Pathfinder's Traveller's Wisdom does (allocation.variantChoices). attributeOptions lists what a build may pick, chooseAttribute picks it, and shownNode resolves it.",
    readme: 'attribute-nodes',
    source: 'passives/attributes.ts',
  },
  classStart: {
    text: "A class's launch point on the hub rim. buildScene filters it out; its direction from the centre is the class's anchor.",
    pkg: TREE_SCENE,
    readme: 'class-anchors',
    source: 'geometry/centre.ts',
  },
  ascendancyStart: {
    text: 'The root of an ascendancy disc. The disc sits far out in the data and is moved into the hub to be drawn.',
    pkg: TREE_SCENE,
    readme: 'ascendancy-discs',
    source: 'geometry/ascendancyDisc.ts',
  },
  ascendancyNormal: {
    text: 'A node of an ascendancy disc, drawn only while its ascendancy is active, moved into the hub with the whole disc.',
    pkg: TREE_SCENE,
    readme: 'ascendancy-discs',
    source: 'geometry/ascendancyDisc.ts',
  },
  ascendancyNotable: {
    text: 'A notable of an ascendancy disc, drawn only while its ascendancy is active, moved into the hub with the whole disc.',
    pkg: TREE_SCENE,
    readme: 'ascendancy-discs',
    source: 'geometry/ascendancyDisc.ts',
  },
};

export function nodeHowItWorks(kind: NodeKind): HowItWorks {
  return NODE_KINDS[kind];
}

/** The node's edges, which every node has. */
export const CONNECTIONS_HOW_IT_WORKS: HowItWorks = {
  text: "Its edges: straight, or an arc where the export's edges table gives the point it bows around and its orbit. buildScene places each edge once, active when both ends are allocated; tree-react draws it as a twin rail.",
  pkg: TREE_SCENE,
  readme: 'connections',
  source: 'scene/connections.ts',
  also: [
    {
      label: 'where an arc comes from in the .psg',
      path: 'packages/poe2-tree-extractor/DATA.md#the-graph-metadatapassiveskillgraphpsg',
    },
  ],
};

export const HUB_HOW_IT_WORKS: HowItWorks = {
  text: "Three images stacked at the centre: the class portrait, the active class's gold ring and the ornate frame on top. Their radii are the sprites' half extent; the frame as it shows is centre.rim. hubArt names the images a build shows.",
  pkg: TREE_SCENE,
  readme: 'hub-layers',
  source: 'geometry/centre.ts',
};

export const CLASS_HOW_IT_WORKS: HowItWorks = {
  text: "A class sits on the hub rim in the direction of its start node (startAngle). The gold ring turns onto it by ringRotation = π/2 + startAngle; its socket in the frame lies the same way. id is the class's index in the tree file; integerId is the game's own number, which Path of Building uses.",
  pkg: TREE_SCENE,
  readme: 'class-anchors',
  source: 'geometry/centre.ts',
};

export const ASCENDANCY_HOW_IT_WORKS: HowItWorks = {
  text: 'The disc sits thousands of units out in the data. ascendancyOffset moves it into the hub, and ascendancyDiscOwner says whose disc it is: a replacing ascendancy plays on the one it replaces. The nodes that grant a skill are listed by ascendancySkills, in tree-core.',
  pkg: TREE_SCENE,
  readme: 'ascendancy-discs',
  source: 'geometry/ascendancyDisc.ts',
  also: [{ label: 'The skills the ascendancies grant (tree-core)', path: 'packages/poe2-tree-core/README.md#skills-the-ascendancies-grant' }],
};

import type { BuildAllocation } from '@poe2-toolkit/tree-core';

import { sourceSetup } from '../inspector/sourceSetup';

/** The imports and calls that produce the three stages the panel shows, for one node, and its background pattern. */
export function codeSample(skill: number, patch: string, allocation: BuildAllocation, hasEffect = false, isAttribute = false): string {
  const effect = hasEffect
    ? `\nconst effect = scene.masteryEffects.find((e) => e.skill === ${skill}); // PlacedEffect, lit once a neighbour is allocated`
    : '';

  const jewel = allocation.jewels?.[skill];
  const circle = jewel
    ? `

// Whether the socket takes the jewel, and why not: a unique, or one that is not basic
const problem = jewelSocketProblem(data, ${skill}, allocation.jewels[${skill}]); // JewelSocketProblem | null

// The jewel's circle: its radius from the jewel's base and lines, then placed, with the nodes inside
const radius = jewelRadius(data, allocation.jewels[${skill}], allocation); // JewelRadius | null
const circle = scene.jewelRadii.find((c) => c.skill === ${skill}); // PlacedJewelRadius`
    : '';

  const attribute = isAttribute
    ? `

// What an allocated attribute node may be: Str/Dex/Int, and the options a passive opens (Traveller's Wisdom)
const options = attributeOptions(node!, allocation.allocated); // NodeOption[]

// The build with the last of them picked, or the same build when the node is not allocated
const picked = chooseAttribute(data, allocation, ${skill}, options.at(-1)!.id);`
    : '';

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { ${isAttribute ? 'attributeOptions, chooseAttribute, ' : ''}${jewel ? 'jewelRadius, jewelSocketProblem, ' : ''}passiveNode, type BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { buildScene } from '@poe2-toolkit/tree-scene';

${sourceSetup(patch, 'GGPK_COLUMNS')}

// Extractor: data.json straight from the game files
const { data: raw } = await extractTree(source);
const exported = raw.nodes[${skill}]; // ExportNode

// Core data: the same node after the GGG adapter
const data = normalizeGggTree(raw, patch);
const node = data.nodes[${skill}]; // TreeNode

// Scene: placed and sized for a build
const allocation = ${JSON.stringify(allocation)} satisfies BuildAllocation;
const scene = buildScene(data, { allocation });
const placed = scene.nodes.find((n) => n.skill === ${skill}); // PlacedNode${effect}

// Its edges: the ones that bow in the export's arc table, and all of them as placed
const bowing = raw.edges?.filter((e) => e.from === ${skill} || e.to === ${skill});
const connections = scene.connections.filter((c) => c.from === ${skill} || c.to === ${skill}); // PlacedConnection[]

// The node as the build has it: what it shows (class overrides, attribute picks), its kind, allocated and visible or not
const passive = passiveNode(data, ${skill}, allocation); // PassiveNode${circle}${attribute}`;
}

/** The calls that say what a build's tree gives, and the attributes out of it. */
export function treeStatsCode(patch: string, allocation: BuildAllocation): string {
  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { statTotals } from '@poe2-toolkit/item-core';
import { characterAttributes, characterResistances } from '@poe2-toolkit/paperdoll-core';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { treeStats, type BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

${sourceSetup(patch, 'GGPK_COLUMNS')}

const { data: raw } = await extractTree(source);
const data = normalizeGggTree(raw, patch);
const allocation = ${JSON.stringify(allocation)} satisfies BuildAllocation;

// Core: each value with the passive, the quest reward or the jewel it comes from, with weapon set 1 held.
// Options: jewels, item-core's itemStats of each by its socket; granted, an amulet's instilled notable
const stats = treeStats(data, allocation, { weaponSet: 1 }); // TreeStat[]
const totals = statTotals(stats); // Record<string, number>, by stat id

// The attributes: the class's own with the stats; for a whole character add paperdoll-core's equipmentStats to them
const { baseStr, baseDex, baseInt } = data.classes.find(({ id }) => id === allocation.classId)!;
const { attributes, breakdown, notApplied } = characterAttributes({ str: baseStr, dex: baseDex, int: baseInt }, stats);

// The resistances, held at their maximum and uncapped; the penalty is of the area the character is in: 40 in Act 5, none in a hideout
const { resistances } = characterResistances(stats, { areaPenalty: 40 });`;
}

/** The calls behind one quest reward: the export, the reward as the build has it, and its place on the ring. */
export function questRewardCode(skill: number, patch: string, allocation: BuildAllocation): string {
  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { questPassives, toggleQuestReward, type BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { buildScene } from '@poe2-toolkit/tree-scene';

${sourceSetup(patch, 'GGPK_COLUMNS')}

// Extractor: the reward and its choices, from data.json
const { data: raw } = await extractTree(source);
const exported = raw.questRewards.filter((reward) => reward.skill === ${skill} || reward.choiceOf === ${skill}); // QuestReward[]

// Core data: the reward as the build has it, taken or not, with its choices and the picked one
const data = normalizeGggTree(raw, patch);
const allocation = ${JSON.stringify(allocation)} satisfies BuildAllocation;
const quest = questPassives(data, allocation).find((passive) => passive.skill === ${skill}); // QuestPassive

// Scene: its place on the ring, and what the game draws it by
const scene = buildScene(data, { allocation });
const placed = scene.questRewards.find((reward) => reward.skill === ${skill}); // PlacedQuestReward

// A click on it: the build with the reward taken, or without it
const next = toggleQuestReward(data, allocation, ${skill});`;
}

/** The calls behind all the quest rewards, and what an importer does with them: a Path of Building export lists them as nodes. */
export function questRewardsCode(patch: string): string {
  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { questPassives } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

${sourceSetup(patch, 'GGPK_COLUMNS')}

const { data: raw } = await extractTree(source);
const data = normalizeGggTree(raw, patch);

// The ids of a Path of Building export's <Spec nodes>: a tree node, Head of the Winter Wolf, and Venom Draught with its pick
const allocation = { allocated: [7344, 34570, 52660], variantChoices: { 52660: 51539 } };
const taken = questPassives(data, allocation).filter((quest) => quest.taken); // QuestPassive[]
const granted = taken.map((quest) => quest.picked ?? quest.reward); // QuestReward[], with the lines the build gets`;
}

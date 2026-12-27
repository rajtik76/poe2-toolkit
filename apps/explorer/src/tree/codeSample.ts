import type { BuildAllocation } from '@poe2-toolkit/tree-core';

import { sourceSetup } from '../inspector/sourceSetup';

/** The imports and calls that produce the three stages the panel shows, for one node, and its background pattern. */
export function codeSample(skill: number, patch: string, allocation: BuildAllocation, hasEffect = false): string {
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

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { ${jewel ? 'jewelRadius, jewelSocketProblem, ' : ''}passiveNode } from '@poe2-toolkit/tree-core';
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
const allocation = ${JSON.stringify(allocation)};
const scene = buildScene(data, { allocation });
const placed = scene.nodes.find((n) => n.skill === ${skill}); // PlacedNode${effect}

// Its edges: the ones that bow in the export's arc table, and all of them as placed
const bowing = raw.edges?.filter((e) => e.from === ${skill} || e.to === ${skill});
const connections = scene.connections.filter((c) => c.from === ${skill} || c.to === ${skill}); // PlacedConnection[]

// The node as the build has it: what it shows (class overrides, attribute picks), its kind, allocated and visible or not
const passive = passiveNode(data, ${skill}, allocation); // PassiveNode${circle}`;
}

/** The calls behind the quest rewards, and what an importer does with them: a Path of Building export lists them as nodes. */
export function questRewardsCode(patch: string): string {
  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';

${sourceSetup(patch, 'GGPK_COLUMNS')}

const { data: raw } = await extractTree(source);
const rewards = new Map(raw.questRewards.map((reward) => [reward.skill, reward])); // QuestReward by skill id

// The ids of a Path of Building export's <Spec nodes>: a tree node, and Head of the Winter Wolf
const exported = [7344, 34570];
const nodes = exported.filter((id) => !rewards.has(id)); // what goes in an allocation
const granted = exported.flatMap((id) => rewards.get(id) ?? []); // QuestReward[]`;
}

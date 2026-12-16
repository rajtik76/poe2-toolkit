import type { BuildAllocation } from '@poe2-toolkit/tree-core';

import { sourceSetup } from '../inspector/sourceSetup';

/** The imports and calls that produce the three stages the panel shows, for one node, and its background pattern. */
export function codeSample(skill: number, patch: string, allocation: BuildAllocation, hasEffect = false): string {
  const effect = hasEffect
    ? `\nconst effect = scene.masteryEffects.find((e) => e.skill === ${skill}); // PlacedEffect, lit once a neighbour is allocated`
    : '';

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { buildScene, shownNode } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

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

// What the build shows on that node (class overrides, attribute picks)
const shown = shownNode(data, ${skill}, allocation);`;
}

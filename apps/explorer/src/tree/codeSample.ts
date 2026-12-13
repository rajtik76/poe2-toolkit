import type { BuildAllocation } from '@poe2-toolkit/tree-core';

/** The imports and calls that produce the three stages the panel shows, for one node. */
export function codeSample(skill: number, patch: string, allocation: BuildAllocation): string {
  return `import { createCdnSource } from '@poe2-toolkit/ggpk';
import { extractTree } from '@poe2-toolkit/tree-extractor';
import { buildScene, shownNode } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';

// Extractor: data.json straight from the game files
const source = await createCdnSource({ patch: '${patch}', tablesDir, cacheDir });
const { data: raw } = await extractTree(source);
const exported = raw.nodes[${skill}]; // ExportNode

// Core data: the same node after the GGG adapter
const data = normalizeGggTree(raw, '${patch}');
const node = data.nodes[${skill}]; // TreeNode

// Scene: placed and sized for a build
const allocation = ${JSON.stringify(allocation)};
const scene = buildScene(data, { allocation });
const placed = scene.nodes.find((n) => n.skill === ${skill}); // PlacedNode

// What the build shows on that node (class overrides, attribute picks)
const shown = shownNode(data, ${skill}, allocation);`;
}

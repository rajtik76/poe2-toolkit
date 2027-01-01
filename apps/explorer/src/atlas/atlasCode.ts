import type { AtlasAllocation } from '@poe2-toolkit/tree-core';
import { sourceSetup } from '../inspector/sourceSetup';

/** The calls that produce the stages the panel shows: of a picked node, or of the tree alone. */
export function atlasCode(tree: string, skill: number | null, allocation: AtlasAllocation, patch: string, option: number | null = null): string {
  const node = skill === null
    ? ''
    : `
const exported = raw.nodes[${skill}]; // AtlasNode
const node = data.nodes[${skill}]; // TreeNode
const placed = scene.nodes.find((n) => n.skill === ${skill}); // PlacedNode

// What a click on it does, and the build after it
const outcome = atlasOutcome(data, allocation, ${skill}); // AllocationOutcome | null
const clicked = toggleAtlasNode(data, allocation, ${skill}); // AtlasAllocation${option === null ? '' : `

// Another of its options
const picked = chooseAtlasOption(data, allocation, ${skill}, ${option});`}
`;
  const core = ['atlasPoints', ...(skill === null ? [] : ['atlasOutcome', 'toggleAtlasNode']), ...(option === null ? [] : ['chooseAtlasOption']), 'treeStats', 'type AtlasAllocation'];

  return `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { buildAtlasTree, buildAtlasTreeGraphics, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { ${core.join(', ')} } from '@poe2-toolkit/tree-core';
import { normalizeGggTree, type GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { buildAtlasScene } from '@poe2-toolkit/tree-scene';

${sourceSetup(patch, 'GGPK_COLUMNS')}

// Extractor: the seven trees of the Atlas as one export, and their art
const raw = await buildAtlasTree(source); // AtlasTreeExport
const { atlases, backgrounds } = await buildAtlasTreeGraphics(source, raw);

// Core: the same model as the character's tree
const data = normalizeGggTree(raw as unknown as GggTreeJson, patch); // TreeData
const allocation: AtlasAllocation = ${JSON.stringify(allocation)};
const points = atlasPoints(data, allocation); // AtlasPoints[], one of each tree
const stats = treeStats(data, allocation); // TreeStat[], of all the trees

// Scene: one tree at a time, with its background and counter in scene.atlas
const scene = buildAtlasScene(data, '${tree}', { allocation }); // Scene
${node}`;
}

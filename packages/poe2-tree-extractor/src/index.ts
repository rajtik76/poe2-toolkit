/** Builds passive-tree data and sprite atlases from a {@link GgpkSource}, in the shape `@poe2-toolkit/tree-core` consumes. Source-agnostic: it downloads nothing itself. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { ascendancySkills, classCatalog } from '@poe2-toolkit/tree-core';
import type { AscendancySkill, CatalogClass } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';

import { buildAtlasTree } from './buildAtlasTree.js';
import type { AtlasTreeExport } from './buildAtlasTree.js';
import { buildAtlasTreeGraphics } from './buildAtlasTreeGraphics.js';
import type { AtlasTreeGraphics } from './buildAtlasTreeGraphics.js';
import { buildCentre  } from './buildCentre.js';
import type {CentreSource} from './buildCentre.js';
import { buildGraphics   } from './buildGraphics.js';
import type {GraphicsResult, GraphicsSource} from './buildGraphics.js';
import { buildTree  } from './buildTree.js';
import type {TreeExport} from './buildTree.js';

export { parsePsg } from './psg.js';
export type { Psg, PsgNode, PsgGroup, PsgConnection, PsgRoot } from './psg.js';

export { packAtlas } from './atlas.js';
export type { AtlasSprite, AtlasFrame, PackedAtlas } from './atlas.js';

export { buildTree } from './buildTree.js';
export type {
  TreeExport,
  ExportNode,
  ExportClass,
  ExportGroup,
  ExportAscendancy,
  ExportEdge,
  ExportRoot,
} from './buildTree.js';

export { buildAtlasTree } from './buildAtlasTree.js';
export type { AtlasNode, AtlasSubTree, AtlasTreeExport } from './buildAtlasTree.js';

export { buildAtlasTreeGraphics } from './buildAtlasTreeGraphics.js';
export type { AtlasTreeGraphics } from './buildAtlasTreeGraphics.js';

export { buildJewelRadii } from './buildJewelRadii.js';

export { buildGraphics } from './buildGraphics.js';
export type { TreeAtlases, GraphicsResult, GraphicsReport, GraphicsSource } from './buildGraphics.js';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export { buildCentre } from './buildCentre.js';
export type { CentreSource } from './buildCentre.js';

export interface TreeBundle {
  data: TreeExport;
  graphics: GraphicsResult;
  centre: Record<string, Buffer>;
  /** The playable classes and their ascendancies (tree-core's `classCatalog` of `data`), small enough to load alone. */
  classes: CatalogClass[];
  /** The nodes of the ascendancies that grant a skill (tree-core's `ascendancySkills` of `data`), small enough to load alone. */
  ascendancySkills: AscendancySkill[];
  /** The Atlas passive tree, apart from the character's `data`. */
  atlasTree: AtlasTreeExport;
  atlasTreeGraphics: AtlasTreeGraphics;
}

export type TreeSource = GgpkSource & GraphicsSource & CentreSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractTree(source: TreeSource): Promise<TreeBundle> {
  const data = await buildTree(source);
  const graphics = await buildGraphics(source, data);
  const centre = await buildCentre(source);
  const atlasTree = await buildAtlasTree(source);
  const atlasTreeGraphics = await buildAtlasTreeGraphics(source, atlasTree);
  // The export is the data.json tree-core's GGG adapter reads; the types differ only in how loosely they spell fields.
  const tree = normalizeGggTree(data as unknown as GggTreeJson, data.tree);

  return { data, graphics, centre, classes: classCatalog(tree), ascendancySkills: ascendancySkills(tree), atlasTree, atlasTreeGraphics };
}

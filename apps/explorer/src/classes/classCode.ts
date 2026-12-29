import { sourceSetup } from '../inspector/sourceSetup';
import type { ClassPick } from './pick';

/** The imports and calls that produce what the classes sheet shows for a pick. */
export function classCode(pick: ClassPick, classId: number, patch: string): string {
  const head = `import { createCdnSource, exportTables } from '@poe2-toolkit/ggpk';
import { extractTree, GGPK_COLUMNS } from '@poe2-toolkit/tree-extractor';
import { ${pick.kind === 'ascendancy' ? 'ascendancySkills, buildAscendancySkills' : 'classCatalog'}, hubArt } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { ascendancyDiscOwner, ascendancyOffset, buildScene, hubBounds } from '@poe2-toolkit/tree-scene';
import { centreSprites } from '@poe2-toolkit/tree-react';

${sourceSetup(patch, 'GGPK_COLUMNS')}

// Extractor: data.json, the centre art and classes.json straight from the game files
const { data: raw, centre, classes } = await extractTree(source);

// Core data and the scene for a build of the class
const data = normalizeGggTree(raw, patch);`;

  if (pick.kind === 'hub') {
    return `${head}
const scene = buildScene(data, { allocation: { classId: ${classId}, allocated: [] } });

classes; // CatalogClass[], also classCatalog(data)
data.classes.find((c) => c.id === ${classId})!.centre; // CentreArt: the hub's layers at native size
scene.centre; // CentreLayout: ring layer radii, the visible frame (rim), each class's anchor
hubBounds(scene); // WorldRect to frame the hub

// The images, and TreeView's prop for them
const art = hubArt(data, ${classId})!; // names in centre/
const sprites = centreSprites(art, (name) => \`/tree/centre/\${name}.png\`);`;
  }

  if (pick.kind === 'class') {
    return `${head}
const scene = buildScene(data, { allocation: { classId: ${classId}, allocated: [] } });

raw.classes[${classId}]; // ExportClass
data.classes.find((c) => c.id === ${classId}); // ClassDef: id is the index in the file, integerId the game's number
scene.centre.classes.find((c) => c.classId === ${classId}); // ClassAnchor: start angle, ring rotation
hubArt(data, ${classId}); // HubArt: the portrait and both rings`;
  }

  const id = JSON.stringify(pick.ascendancy);

  return `${head}
const scene = buildScene(data, { allocation: { classId: ${classId}, ascendId: ${id}, allocated: [] } });

const cls = data.classes.find((c) => c.id === ${classId})!;
const asc = cls.ascendancies.find((a) => a.id === ${id})!; // AscendancyDef
raw.classes[${classId}]!.ascendancies.find((a) => a.id === asc.internalId); // its ExportClass entry
const skills = ascendancySkills(data); // AscendancySkill[], also ascendancy-skills.json: the nodes that grant a skill
buildAscendancySkills(skills, { ascendId: ${id}, allocated: [] }); // string[]: the gems a build has of them, here with no node allocated
ascendancyDiscOwner(scene, ${id}); // whose disc and nodes it plays on
ascendancyOffset(scene, ${id}); // the shift that moves that disc into the hub
hubArt(data, ${classId}, ${id}); // HubArt: its portrait and both rings`;
}

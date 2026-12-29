/**
 * The classes a player can pick and their ascendancies, as a small catalog: what a class or ascendancy picker, a
 * label or a portrait gallery needs, without the rest of the tree. tree-extractor writes it as `classes.json`, so a
 * page or a server in any language gets it without loading the tree; with the tree loaded, `classCatalog` gives the
 * same shape.
 */

import { ascendancyPortraitArt, classPortraitArt } from './hubArt.js';
import type { ClassDef, TreeData } from './types.js';

export interface CatalogAscendancy {
  /** The build's ascendancy key, {@link AscendancyDef.id}: the display name, as PoB writes it. */
  id: string;
  name: string;
  /** GGG internal id, e.g. `Witch3b`. */
  internalId: string;
  /** Id of the ascendancy whose disc and nodes this one plays on (the Abyssal Lich on the Lich's). */
  replaces?: string;
  /** Its portrait in tree-extractor's `centre/`. */
  portrait: string;
}

export interface CatalogClass {
  /** {@link ClassDef.id}: the index in the tree file's classes, which `BuildAllocation.classId` refers to. */
  id: number;
  /** {@link ClassDef.integerId}: the game's number of the class, as Path of Building has it. */
  integerId?: number;
  name: string;
  /** Its portrait in tree-extractor's `centre/`. */
  portrait: string;
  ascendancies: CatalogAscendancy[];
}

/**
 * Whether a player can pick the class. GGG still ships PoE1 placeholder classes (Marauder and Templar in 1.0): they
 * share a start node with a real class but have no ascendancies.
 */
export function isPlayableClass(cls: ClassDef): boolean {
  return cls.ascendancies.length > 0;
}

/** The playable classes in the data's order, each with its released ascendancies. */
export function classCatalog(data: TreeData): CatalogClass[] {
  return data.classes.filter(isPlayableClass).map((cls) => ({
    id: cls.id,
    ...(cls.integerId !== undefined ? { integerId: cls.integerId } : {}),
    name: cls.name,
    portrait: classPortraitArt(cls.name),
    ascendancies: cls.ascendancies.map((asc) => ({
      id: asc.id,
      name: asc.name,
      internalId: asc.internalId,
      ...(asc.replaces !== undefined ? { replaces: asc.replaces } : {}),
      portrait: ascendancyPortraitArt(asc.name),
    })),
  }));
}

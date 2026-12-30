/** `@poe2-toolkit/paperdoll-extractor`: builds the equipment panel (the paper doll) from a GGPK source. It downloads nothing itself. */

import { buildPaperdollIcons } from './buildIcons.js';
import type { PaperdollIconsResult } from './buildIcons.js';
import { buildPaperdoll } from './buildPaperdoll.js';
import type { PaperdollData, PaperdollSource } from './buildPaperdoll.js';

export { buildPaperdoll, MEASURED, paperdollArt, paperdollSprites } from './buildPaperdoll.js';
export type {
  PaperdollArt,
  PaperdollBox,
  PaperdollCharms,
  PaperdollData,
  PaperdollJewelSockets,
  PaperdollOrigin,
  PaperdollOtherSetSlot,
  PaperdollPiece,
  PaperdollSlot,
  PaperdollSockets,
  PaperdollSource,
  PaperdollTattoos,
  PaperdollWeaponSetTab,
} from './buildPaperdoll.js';
export { buildPaperdollIcons } from './buildIcons.js';
export type { PaperdollIconsResult } from './buildIcons.js';
export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface PaperdollBundle {
  data: PaperdollData;
  /** The art as PNGs, each under its DDS path with `.png`. */
  icons: PaperdollIconsResult;
}

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractPaperdoll(source: PaperdollSource): Promise<PaperdollBundle> {
  const data = await buildPaperdoll(source);

  return { data, icons: await buildPaperdollIcons(source, data) };
}

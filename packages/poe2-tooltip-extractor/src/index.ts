/** Builds what `@poe2-toolkit/tooltip-core` draws tooltips from: the game's text colours, keyword popups and tooltip art. Source-agnostic: it downloads nothing itself. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';

import { buildTooltipIcons, TOOLTIP_ART } from './art.js';
import type { TooltipIconsResult } from './art.js';
import { readMarkupColours } from './colours.js';
import { buildKeywords } from './keywords.js';

export { buildTooltipIcons, TOOLTIP_ART } from './art.js';
export type { TooltipIconsResult } from './art.js';
export { parseMarkupColours, readMarkupColours, UI_SETTINGS_PATH } from './colours.js';
export { buildKeywords } from './keywords.js';
export { GGPK_TABLES } from './tables.js';

export interface TooltipBundle {
  data: TooltipData;
  /** The tooltip art as PNGs, keyed by `iconFile` of each sprite name in `data.art`. */
  icons: TooltipIconsResult;
}

export type TooltipSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractTooltips(source: TooltipSource): Promise<TooltipBundle> {
  const [colours, keywords, icons] = await Promise.all([
    readMarkupColours(source),
    buildKeywords(source),
    buildTooltipIcons(source),
  ]);

  return { data: { colours, keywords, art: TOOLTIP_ART }, icons };
}

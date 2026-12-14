/** Builds what `@poe2-toolkit/tooltip-core` draws tooltips from: the game's text colours, keyword popups and tooltip art. Source-agnostic: it downloads nothing itself. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';

import { buildAnointments } from './anointments.js';
import { buildTooltipIcons, TOOLTIP_ART } from './art.js';
import type { TooltipIconsResult } from './art.js';
import { readMarkupColours } from './colours.js';
import { buildKeywords } from './keywords.js';

export { buildAnointments } from './anointments.js';
export { buildTooltipIcons, TOOLTIP_ART } from './art.js';
export type { TooltipIconsResult } from './art.js';
export { parseMarkupColours, readMarkupColours, UI_SETTINGS_PATH } from './colours.js';
export { buildKeywords } from './keywords.js';
export { GGPK_TABLES } from './tables.js';

export interface TooltipBundle {
  data: TooltipData;
  /** The tooltip art and the anointment items' icons as PNGs, keyed by `iconFile` of each sprite name or DDS path. */
  icons: TooltipIconsResult;
}

export type TooltipSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractTooltips(source: TooltipSource): Promise<TooltipBundle> {
  const [colours, keywords, anointments] = await Promise.all([
    readMarkupColours(source),
    buildKeywords(source),
    buildAnointments(source),
  ]);
  const icons = await buildTooltipIcons(source, anointments);

  return { data: { colours, keywords, art: TOOLTIP_ART, anointments }, icons };
}

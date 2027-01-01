/** Builds what `@poe2-toolkit/tooltip-core` draws tooltips from: the game's text colours, keyword popups and tooltip art. Source-agnostic: it downloads nothing itself. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';

import { buildAnointments } from './anointments.js';
import { buildTooltipIcons, TOOLTIP_ART } from './art.js';
import type { TooltipIconsResult } from './art.js';
import { parseMarkupColours, parseMarkupImages, parseUiColours, readUiSettings } from './colours.js';
import { buildFrames } from './frames.js';
import { buildJewelRadii } from './jewelRadii.js';
import { buildKeywordItems } from './keywordItems.js';
import { buildKeywords } from './keywords.js';
import { buildStrings } from './strings.js';

export { buildAnointments } from './anointments.js';
export { buildTooltipIcons, SUPPORT_BOXES_SPRITE, TOOLTIP_ART } from './art.js';
export type { TooltipIconsResult } from './art.js';
export { parseMarkupColours, parseMarkupImages, parseUiColours, readMarkupColours, readUiSettings, UI_SETTINGS_PATH } from './colours.js';
export { buildFrames } from './frames.js';
export type { FrameSource } from './frames.js';
export { buildJewelRadii } from './jewelRadii.js';
export { buildKeywordItems } from './keywordItems.js';
export { buildKeywords } from './keywords.js';
export { buildStrings } from './strings.js';
export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface TooltipBundle {
  data: TooltipData;
  /** The tooltip art, the item frames' art and the icons of the anointment items and of the items a text names as PNGs, keyed by `iconFile` of each sprite name or DDS path. */
  icons: TooltipIconsResult;
}

export type TooltipSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractTooltips(source: TooltipSource): Promise<TooltipBundle> {
  const [uiSettings, keywords, keywordItems, anointments, strings, frames, jewelRadii] = await Promise.all([
    readUiSettings(source),
    buildKeywords(source),
    buildKeywordItems(source),
    buildAnointments(source),
    buildStrings(source),
    buildFrames(source),
    buildJewelRadii(source),
  ]);
  const colours = { ...parseMarkupColours(uiSettings), ...parseUiColours(uiSettings) };
  const images = parseMarkupImages(uiSettings);
  const icons = await buildTooltipIcons(source, anointments, TOOLTIP_ART, images, frames, keywordItems);

  return { data: { colours, keywords, keywordItems, art: TOOLTIP_ART, anointments, strings, images, frames, jewelRadii }, icons };
}

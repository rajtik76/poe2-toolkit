import { sourceSetup } from '../inspector/sourceSetup';

/**
 * The calls that produce each tab of an augment: its entry and icons, the slots of it a base takes and where it does
 * not go, and its tooltip alone and socketed. `base` is a base it applies to, for the slots; none leaves that call out.
 */
export function augmentCode(id: string, base: string | null, patch: string): string {
  const key = JSON.stringify(id);
  const slots =
    base === null
      ? ''
      : `
// item-core: the slots of it that apply to a base, those whose lines the base's tooltip shows
const slots = augmentSlots(items[${JSON.stringify(base)}]!, augment); // string[]
`;

  return `import { createCdnSource, exportTables, iconFile } from '@poe2-toolkit/ggpk';
import { augmentSlots } from '@poe2-toolkit/item-core';
import { extractItems, GGPK_COLUMNS as ITEM_COLUMNS } from '@poe2-toolkit/item-extractor';
import { extractRunes, GGPK_COLUMNS as RUNE_COLUMNS } from '@poe2-toolkit/rune-extractor';
import { extractTooltips, GGPK_COLUMNS as TOOLTIP_COLUMNS } from '@poe2-toolkit/tooltip-extractor';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';

${sourceSetup(patch, '[...RUNE_COLUMNS, ...ITEM_COLUMNS, ...TOOLTIP_COLUMNS]')}

// Extractors: the augments with their icons and socket art, the bases they go in, the tooltip data
const { data: runes, icons } = await extractRunes(source); // PNGs by iconFile
const { data: items } = await extractItems(source);
const { data: tooltipData } = await extractTooltips(source);
const augment = runes[${key}]!; // undefined for an id the data lacks
const icon = augment.icon === null ? null : icons.icons[iconFile(augment.icon)]; // its inventory icon
const socketArt = augment.socketArtShown; // what a socket holding it shows, also in icons
${slots}
// Core: the tooltip as data, alone as in the stash, and socketed as in an item's socket
const alone = buildTooltip({ kind: 'augment', id: ${key}, augmentData: runes }, tooltipData); // Tooltip
const socketed = buildTooltip({ kind: 'augment', id: ${key}, augmentData: runes, socketed: true }, tooltipData); // Tooltip`;
}

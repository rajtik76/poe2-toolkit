import type { DataSheetKey } from './sheets';

/** What the overview says of a sheet: what it shows, and the packages behind it. */
export interface SheetAbout {
  about: string;
  packages: readonly string[];
}

export const SHEET_ABOUT: Record<DataSheetKey, SheetAbout> = {
  tree: { about: 'Every node, at each stage from the game files to the drawing', packages: ['tree-extractor', 'tree-core', 'tree-scene', 'tree-react'] },
  atlas: { about: 'The seven passive trees of the Atlas: allocate them, pick the options', packages: ['tree-extractor', 'tree-core', 'tree-scene', 'tree-react'] },
  classes: { about: 'The hub in the middle of the tree and every ascendancy', packages: ['tree-extractor', 'tree-core', 'tree-scene', 'tree-react'] },
  paperdoll: { about: 'The equipment panel, its slots and what they hold', packages: ['paperdoll-extractor', 'paperdoll-core', 'paperdoll-scene', 'paperdoll-react'] },
  skills: { about: "The game's skills window, each skill with its supports", packages: ['skillpanel-extractor', 'gem-core', 'skillpanel-scene', 'skillpanel-react'] },
  items: { about: 'Every base and unique, made magic or rare by the rules of the game', packages: ['item-extractor', 'item-core'] },
  mods: { about: 'Modifiers, their tiers and the bases they roll on', packages: ['mod-extractor', 'mod-core'] },
  gems: { about: 'Skills and supports, their levels and requirements', packages: ['gem-extractor', 'gem-core'] },
  augments: { about: 'Runes, soul cores and idols, and what they do in a socket', packages: ['rune-extractor', 'item-core'] },
  tooltips: { about: "The game's tooltips, with their keyword popups", packages: ['tooltip-extractor', 'tooltip-core', 'tooltip-react'] },
};

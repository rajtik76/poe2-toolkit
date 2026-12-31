/** The augments sheet's "How it works" notes: the augment, where it goes, and its tooltip. */

import type { HowItWorks } from './howItWorks';
import { ITEM_CORE_HOW_IT_WORKS } from './itemNotes';
import { TOOLTIP_CORE_HOW_IT_WORKS } from './tooltipNotes';

export const RUNE_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "rune-extractor reads every augment (SoulCores: runes, soul cores, idols) by the game's id (BaseItemTypes.Id), its name inside: its kind (SoulCoreTypes) and the stat of an item that raises the effect of that kind (effectStat: tooltip-core raises each augment by it), the level it requires, its limit (SoulCoreLimits), whether it is socket-bound and where it does not go (a unique, jewellery, a corrupted or sanctified item). canSocketInMartialArtistSlots says which go in the Martial Artist's chakras, no item's sockets. Its effects and bonded effects are rendered by the game's stat descriptions, each after the slot it applies to as the game names it; slotClasses and slotFlags say which item classes a slot takes, for item-core. icons holds its inventory icon and the art a socket holding it shows: socketArtShown, CustomSocketArt's where the table has a row, else its kind's. A warping rune gives the item it is socketed in a tag (itemTags, from Expedition2WarpingRuneStatToTag: Medved's Tending gives a body armour soul), which the mods' spawn weights read: item-core's augmentTags gives the tags it gives each kind of base, itemTags an item's own and its augments'.",
  pkg: 'poe2-rune-extractor',
  readme: 'data-the-runes-runedata',
  source: 'buildRunes.ts',
  also: [{ label: 'Where the data lives (DATA.md)', path: 'packages/poe2-rune-extractor/DATA.md' }],
};

export const AUGMENT_HOW_IT_WORKS = [RUNE_EXTRACTOR_HOW_IT_WORKS, ITEM_CORE_HOW_IT_WORKS, TOOLTIP_CORE_HOW_IT_WORKS] as const;

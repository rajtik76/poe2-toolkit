/** The paper doll sheet's "How it works" notes: the panel, the scene, the view, and the items and tooltips in it. */

import type { HowItWorks } from './howItWorks';
import { ITEM_CORE_HOW_IT_WORKS } from './itemNotes';

export const PAPERDOLL_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "paperdoll-extractor reads the equipment panel: the ten equipment slots of ItemBoxPaperDollInventoryLayout (their size in cells and their place), the second and the third weapon set at the first set's places, and the PoE2 panel's art. What no file places (the flasks, the charms, the weapon set tabs, the small slots of the other sets, how sockets sit on an item's art) was measured on the game's panel to a pixel; each such box says so (source: 'measured'). The third ring, which only a screenshot shows, says source: 'inferred', and so do the jewel sockets: their ring (JewelSocketEmpty) and each jewel's fill over it, Ruby red, Emerald green, Sapphire blue, Diamond its own, which no table links to the jewel.",
  pkg: 'poe2-paperdoll-extractor',
  readme: 'data-the-panel-paperdolldata',
  source: 'buildPaperdoll.ts',
  also: [{ label: 'Where the data lives and how it was measured (DATA.md)', path: 'packages/poe2-paperdoll-extractor/DATA.md' }],
};

export const PAPERDOLL_CORE_HOW_IT_WORKS: HowItWorks = {
  text: "buildScene puts item-core's items in the panel: each item's art at its base's size in cells, centred in its slot, its sockets over it, two to a row, the third under the second (the ring, and the augment's socket art: rune-extractor's socketArtShown), its jewel sockets placed as the sockets are, row by row (Tabula Rasa's six in a block of two by three: the jewel socket's ring and the jewel's fill over it), the weapon set shown in the big slots and the other sets' items in the small ones, and the charm slots the belt opens (its Has (1-3) Charm Slots as rolled). Its options say what only some characters have: a third weapon set, a third ring, the passives that let an off hand beside a two-handed weapon. A two-handed weapon blocks its off hand and shows its ghost there, a bow aside (a quiver goes there); the items given for slots it does not draw are listed (unshown). tooltip-core's instanceData picks the records some equipment needs, for a page that gets only those. slotTakes says whether a slot takes an item by its base's inventoryType, a one-hand weapon in the off hand too.",
  pkg: 'poe2-paperdoll-core',
  readme: 'the-scene',
  source: 'scene.ts',
  also: [{ label: 'Which slot takes which item', path: 'packages/poe2-paperdoll-core/README.md#which-slot-takes-which-item' }],
};

export const PAPERDOLL_REACT_HOW_IT_WORKS: HowItWorks = {
  text: "PaperdollView draws the scene's view of the panel at any width and nothing else: the panel's art, the items, the sockets and the jewel sockets, the tabs, a two-handed weapon's ghost. An app draws its own over a slot (slotOverlay), outlines slots (highlighted) and picks an empty slot (onSelect). An item's tooltip shows beside it, a socketed augment's beside its socket and a socketed jewel's beside its item's (both, as the game shows them), never over them, through tooltip-react, scaled by tooltipScale; tooltip-core's itemInstanceInput turns item-core's item into the item tooltip's input, an augment is shown socketed in that item (item-core's augmentSlots).",
  pkg: 'poe2-paperdoll-react',
  readme: 'what-it-draws',
  source: 'PaperdollView.tsx',
  also: [{ label: "An item as item-core holds it (tooltip-core)", path: 'packages/poe2-tooltip-core/README.md#an-item-as-item-core-holds-it' }],
};

export const PAPERDOLL_HOW_IT_WORKS = [PAPERDOLL_EXTRACTOR_HOW_IT_WORKS, PAPERDOLL_CORE_HOW_IT_WORKS, PAPERDOLL_REACT_HOW_IT_WORKS, ITEM_CORE_HOW_IT_WORKS] as const;

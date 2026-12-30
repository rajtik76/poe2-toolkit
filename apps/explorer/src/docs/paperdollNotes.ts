/** The paper doll sheet's "How it works" notes: the panel, the items worn, the scene, the view, and the items and tooltips in it. */

import type { HowItWorks } from './howItWorks';
import { ITEM_CORE_HOW_IT_WORKS } from './itemNotes';

export const PAPERDOLL_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "paperdoll-extractor reads the equipment panel: the ten equipment slots of ItemBoxPaperDollInventoryLayout (their size in cells and their place), the second and the third weapon set at the first set's places, and the PoE2 panel's art. What no file places (the flasks, the charms, the weapon set tabs, the small slots of the other sets, how sockets sit on an item's art) was measured on the game's panel to a pixel; each such box says so (source: 'measured'). The charm slots past the third sit in a frame of two rows (charms, with the rule of what opens them), the Transcendent limbs beside the gloves and the boots, each slot with its own picture (itemArt). The runes tattooed on the body (tattoos) have a button on the doll and a panel of their own, five sockets in the order of ChakraSlots. The third ring, which only a screenshot shows, says source: 'inferred', and so do the jewel sockets: their ring (JewelSocketEmpty) and each jewel's fill over it, Ruby red, Emerald green, Sapphire blue, Diamond its own, which no table links to the jewel.",
  pkg: 'poe2-paperdoll-extractor',
  readme: 'data-the-panel-paperdolldata',
  source: 'buildPaperdoll.ts',
  also: [{ label: 'Where the data lives and how it was measured (DATA.md)', path: 'packages/poe2-paperdoll-extractor/DATA.md' }],
};

export const PAPERDOLL_CORE_HOW_IT_WORKS: HowItWorks = {
  text: "wornEquipment says which items a character wears, by the game's rules, and why another is not: slotTakes whether a slot takes an item by its base's inventoryType, a one-hand weapon in the off hand too; charmSlots how many charm slots the belt opens (its Has (1-3) Charm Slots as rolled, its +1 Charm Slot and that of an augment in its sockets, 6 at most). Beside a one-hand weapon the off hand takes what the game lets together: a claw goes with another claw alone; a shield or a focus beside any other weapon; a sceptre with any other weapon but a sceptre; a wand, a spear and a flail with no other weapon than a sceptre. Its options say what only some characters have: a third weapon set, a third ring, the charm slots passives add, the passives that let an off hand beside a two-handed weapon. A two-handed weapon blocks its off hand, a bow aside (a quiver goes there); the items given for slots that are not shown are listed (unshown). tattooProblem says whether a rune goes in a socket on the body, tattooStats what those there give. shownSlots says which slots the game would show: the charm slots past the third once a fourth is opened, a limb's while it holds one. An app that shows others, as a planner, names them (options.slots); that opens none.",
  pkg: 'poe2-paperdoll-core',
  readme: 'the-items-worn',
  source: 'worn.ts',
  also: [{ label: 'Which slot takes which item', path: 'packages/poe2-paperdoll-core/README.md#which-slot-takes-which-item' }],
};

export const PAPERDOLL_SCENE_HOW_IT_WORKS: HowItWorks = {
  text: "buildScene puts the items worn in the panel: each item's art at its base's size in cells, centred in its slot, its sockets over it, two to a row, the third under the second, a staff's two one under the other (the ring, and the augment's socket art: rune-extractor's socketArtShown), its jewel sockets placed as the sockets are, row by row (Tabula Rasa's six in a block of two by three: the jewel socket's ring and the jewel's fill over it), the weapon set shown in the big slots and the other sets' items in the small ones. A two-handed weapon shows its ghost in the off hand it leaves nothing to, and a charm slot that is not opened its locked art, an empty limb slot, shown on request alone, its picture (emptyArt). tooltip-core's instanceData picks the records some equipment needs, for a page that gets only those.",
  pkg: 'poe2-paperdoll-scene',
  readme: 'the-scene',
  source: 'scene.ts',
};

export const PAPERDOLL_REACT_HOW_IT_WORKS: HowItWorks = {
  text: "PaperdollView draws the scene's view of the panel at any width and nothing else: the panel's art, the items, the sockets and the jewel sockets, the tabs, a two-handed weapon's ghost. The button of the runes on the body opens their panel over the doll, as high as it, so a finger hits a socket on a phone; the game has it beside the inventory (TattooPanel, to draw it there). An app draws its own over a slot (slotOverlay), outlines slots (highlighted) and picks an empty slot (onSelect). An item's tooltip shows beside it, a socketed augment's or jewel's beside its socket, only the tooltip of what the pointer is on, never over it, through tooltip-react, scaled by tooltipScale; tooltip-core's itemInstanceInput turns item-core's item into the item tooltip's input, an augment is shown socketed in that item (item-core's itemAugmentSlots).",
  pkg: 'poe2-paperdoll-react',
  readme: 'what-it-draws',
  source: 'PaperdollView.tsx',
  also: [{ label: "An item as item-core holds it (tooltip-core)", path: 'packages/poe2-tooltip-core/README.md#an-item-as-item-core-holds-it' }],
};

export const EQUIPMENT_STATS_HOW_IT_WORKS: HowItWorks = {
  text: "equipmentStats lists what everything worn gives with one weapon set held: each item's itemStats with its slot, and the runes on the body, each value with its source; an item its slot does not take gives nothing. A local_ stat is of its item, not of the character. characterAttributes makes Strength, Dexterity and Intelligence of these, the tree's treeStats and the class's own, with what each is made of, and gives back in notApplied the stats that change them and are not counted. characterResistances makes the four resistances of the same stats, held at their maximum and uncapped, with the penalty of the area the character is in.",
  pkg: 'poe2-paperdoll-core',
  readme: 'what-the-equipment-gives-its-stats',
  source: 'equipmentStats.ts',
  also: [{ label: 'the attributes', path: 'packages/poe2-paperdoll-core/README.md#strength-dexterity-and-intelligence' }, { label: 'the resistances', path: 'packages/poe2-paperdoll-core/README.md#fire-cold-lightning-and-chaos-resistance' }],
};

export const PAPERDOLL_HOW_IT_WORKS = [PAPERDOLL_EXTRACTOR_HOW_IT_WORKS, PAPERDOLL_CORE_HOW_IT_WORKS, EQUIPMENT_STATS_HOW_IT_WORKS, PAPERDOLL_SCENE_HOW_IT_WORKS, PAPERDOLL_REACT_HOW_IT_WORKS, ITEM_CORE_HOW_IT_WORKS] as const;

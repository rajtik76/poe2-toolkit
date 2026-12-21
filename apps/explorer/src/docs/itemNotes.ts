/** The items sheet's "How it works" notes: the item, the mods that go on it, and its tooltip. */

import type { HowItWorks } from './howItWorks';
import { TOOLTIP_CORE_HOW_IT_WORKS } from './tooltipNotes';

export const ITEM_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "item-extractor reads every base (BaseItemTypes, with its class, requirements, defences, weapon stats, flask values, the skills it grants and its implicits) and every unique (UniqueStashLayout: its name as the game shows it, Words.Text2 as Path of Building names it, and its name in the game's data beside it, internalName, which stays when the game renames it; its art and stash category, its art variants, one per row of its name, and whether the stash tab shows its empty slot, showIfEmpty; the game's data has no unique's base or mods, they are the server's). gearCategory puts both in one vocabulary of slots, a base's from its class by a hand list, as no table links them: the sheet's slot filter. A base's item templates (the .it chain BaseItemTypes.InheritsFrom names) give its tags, the sockets it rolls (maxSockets), the equipment slot it goes in (inventoryType), its rarities (no rare flask: the rarity control) and its quality (none on jewellery: the quality chip). icons holds each item's PNG and each granted skill's. socketCap and qualityCap are the most sockets and quality an item of the base can have by every route the game has: an Exceptional base, corruption, the Vaal Infuser. uniqueList gives every unique by its key with its internalName, for an app that maps its own unique data (Path of Building's, a trade site's) to the definitions item-core takes. A gear base's name may be several rows of BaseItemTypes, each a base of its own (baseVariants, each with its id): Two-Stone Ring's three pairs of resistances, Shrine Sceptre's three Purities and the Impurity only a unique is on (uniqueOnly).",
  pkg: 'poe2-item-extractor',
  readme: 'data-the-items-itemdata',
  source: 'buildItems.ts',
  also: [{ label: 'Where the data lives (DATA.md)', path: 'packages/poe2-item-extractor/DATA.md' }],
};

export const MOD_EXTRACTOR_HOW_IT_WORKS: HowItWorks = {
  text: "mod-extractor reads every mod with its rolls, families and spawn weights, and its tags as the game names them (Mods.ImplicitTags, Tags.DisplayString). Each roll keeps its raw range (min, max) and the range its line shows (displayMin, displayMax: a leech roll of 700-800 shows 7-8); a desecrated mod (domain 28) is marked desecrated, and a mod an essence gives carries the item classes it goes on (essenceItemClasses, from EssenceMods). A base made magic or rare takes its mods by the game's rules, from addableMods: a prefix or a suffix with a slot left (1 + 1 magic, 3 + 3 rare), that rolls on the base (its domain and its first matching spawn weight), sharing no family with a mod it has, of a level within the item level. Rolling picks among them by spawnWeight, as the game does; gameTier gives the tier the game shows, counted over the ladders (mod-ladders.json). rawModValues goes back from the numbers a tooltip shows to a mod's raw values, each roll's range searched for the value its line shows so.",
  pkg: 'poe2-mod-extractor',
  readme: 'building-a-magic-or-rare-item',
  source: 'rolls.ts',
  also: [{ label: 'The tier the game shows', path: 'packages/poe2-mod-extractor/README.md#the-tier-the-game-shows' }],
};

export const ITEM_CORE_HOW_IT_WORKS: HowItWorks = {
  text: "item-core makes the pick an item as a player has it (newItem: as many sockets as the base rolls) and says which augment goes in a socket: socketProblem checks the augment's slots against the base (rune-extractor's slotClasses and slotFlags, item-extractor's itemClass and classFlags: Martial Weapon on a martial weapon, Armour on armour, All Equipment anywhere), a unique, jewellery, a corrupted item and its limit. A socket's options are those it lets in; socketedAugments gives the tooltip the augments and their slots that apply, so it shows their lines summed. socketLimit and qualityLimit say how many sockets and how much quality one item may have, its mods, an Exceptional base and corruption counted. An item has jewel sockets beside them (jewels, each a jewel item): a unique's own, or the one Cadigan's Epiphany makes on gloves, where socket destroys the augment sockets and keeps it as socketsDestroyedBy. jewelProblem says which jewel goes in: one of the class Jewel, not a unique, and of the jewels its mods name (jewelsTaken: Safrin's Resolve's Rubies). assembleItem puts the pick together from its parts (base or unique, rarity, item level, quality, mods, augments, jewels), each checked by the game's rules: the item the game can have, or ItemPartsError with every problem of the parts, which the sheet shows for a link that makes no such item. A unique's base, mods and sockets are not in the game's data: an app supplies them as definitions (data.uniques), newUnique makes one at the options picked, checkUniqueDefinitions reports what does not fit the data, uniqueModProblems checks an item's values against its definition. An item names the row of its base's name it is (baseVariant: the sheet's Base control) and is read as that row (itemBase): its implicits, the skill it grants, its art; a definition or its options name a unique's row (Guiding Palm's Cold on the Shrine Sceptre of Purity of Ice).",
  pkg: 'poe2-item-core',
  readme: 'which-augment-goes-where',
  source: 'sockets.ts',
};

export const ITEM_HOW_IT_WORKS = [ITEM_EXTRACTOR_HOW_IT_WORKS, MOD_EXTRACTOR_HOW_IT_WORKS, ITEM_CORE_HOW_IT_WORKS, TOOLTIP_CORE_HOW_IT_WORKS] as const;

/**
 * What paperdoll-core reads of the extractors' data, spelled out here so the package depends on none of them:
 * paperdoll-extractor's `PaperdollData`, item-extractor's `Item`, mod-extractor's `Mod` and rune-extractor's `Rune` fit
 * these shapes (a test keeps them so).
 */

import type { AugmentEffects, ItemInstance, UniqueDefinition } from '@poe2-toolkit/item-core';

/** A slot of the equipment panel, by what goes in it. */
export interface DollSlot {
  /** `Helm1`, `Weapon1`, `Weapon2` (the second weapon set's), `LifeFlask`, `Charm1`. */
  id: string;
  /** The items it takes, by item-extractor's `inventoryType`. */
  inventoryType: string;
  /** Narrower than `inventoryType` where the slot takes some of its items only, by `itemClass`. */
  itemClasses?: readonly string[];
  weaponSet?: 1 | 2 | 3;
  /** Set on a charm slot, which the belt opens: paperdoll-extractor's art for one it does not. */
  locked?: object;
  /** A slot a character has only once something gives it: the third ring, the third weapon set's, the fourth charm slot on, a limb's. */
  unlockable?: true;
  /** A limb's slot: nothing opens it, the game shows it only while an item is in it. */
  wornOnly?: true;
}

/** A base or a unique, as item-extractor gives it under its name. */
export interface DollItem {
  itemClass: string | null;
  /** The slot it goes in: `Weapon`, `Offhand`, `Helm`. `null` on a unique: its base's counts. */
  inventoryType: string | null;
  /** `ONE_HAND` on a weapon that goes in the off hand too. `null` on a unique. */
  classFlags: readonly string[] | null;
  /** A two-handed weapon: the off hand stays empty beside it, but for what a passive lets in. */
  twoHanded?: boolean;
  /** Its size in cells. `null` on a unique. */
  width: number | null;
  height: number | null;
  /** Its art, a DDS path. A unique has its own. */
  icon: string | null;
  /** The item class jewellery takes augments as (item-extractor's `socketsAs`): what of an augment applies to it. */
  socketsAs?: string | null;
  /** Its implicit mods, by mod-extractor's key. */
  implicits: readonly string[];
  /** A unique's art variants (item-extractor's `variants`), the one an option of its definition picks drawn. */
  variants?: readonly { icon: string | null }[] | null;
  /**
   * The rows of a base's name, each a base of its own (item-extractor's `baseVariants`): an item that names one
   * (item-core's `ItemInstance.baseVariant`) goes where that row goes, drawn in its art.
   */
  baseVariants?: readonly (DollItem & { id: string })[] | null;
}

/** A mod, as mod-extractor gives it under its key: the range of each stat it rolls. */
export interface DollMod {
  rolls: readonly { stat: string; min: number; max: number }[];
}

/** A socket of the runes tattooed on the body, by the item class whose runes go in it. */
export interface DollTattooSocket {
  itemClass: string;
}

/** What the rules read of an augment: what it does to an item, and whether it goes on the body. */
export type DollAugmentRules = AugmentEffects & {
  /** Whether it goes in a socket on the body (rune-extractor's). Without it, it goes in none. */
  canSocketInMartialArtistSlots?: boolean;
};

/** Why a rune does not go in a socket on the body: the data has no such augment, the body no such socket, or the socket does not take it. */
export type TattooProblem = 'unknown' | 'no-socket' | 'slot';

/** A socket on the body, and the rune in it. */
export interface WornTattoo {
  /** The item class whose runes go in it. */
  itemClass: string;
  /** The rune given for it, whether it goes there or not, or `null`. */
  rune: string | null;
  /** The rune's own slots that apply there: what its tooltip and its stats are read by. None with a `problem`. */
  slots: string[];
  problem: TattooProblem | null;
}

/** The data the rules read. */
export interface PaperdollCoreData {
  /** The panel, its slots only. */
  layout: { slots: readonly DollSlot[]; tattoos?: { sockets: readonly DollTattooSocket[] } };
  items: Readonly<Record<string, DollItem>>;
  mods: Readonly<Record<string, DollMod>>;
  /** The augments (rune-extractor's), for the charm slots those in an item's sockets add. Without them, none are added. */
  augments?: Readonly<Record<string, DollAugmentRules>>;
  /** The uniques' definitions an app supplies (item-core's `data.uniques`): the art an option of one picks. */
  uniques?: readonly UniqueDefinition[];
}

/** The items a character wears, each by the id of the slot it is in (`Helm1`, `Weapon2`, `Charm1`). */
export type Equipment = Readonly<Partial<Record<string, ItemInstance>>>;

/** Why an item given for a slot is not worn in it. */
export type SlotProblem =
  /** The data has no such slot, or no such base or unique. */
  | 'unknown'
  /** The slot does not take the item. */
  | 'slot'
  /** A charm slot past those the character has, or another slot it has not, shown because the app asked for it. */
  | 'locked'
  /** An off hand slot beside a two-handed weapon, which leaves no off hand (a bow's quiver aside). */
  | 'blocked';

/**
 * A passive that lets an off hand beside a two-handed weapon: Giant's Blood (a two-handed sword, axe or mace in one
 * hand, beside what goes with a one-handed one, another of them too), Lord of the Wilds (a sceptre that is no unique
 * beside a talisman), Instruments of Power (a focus beside a staff), Arcane Archery (a wand beside a bow), as their own
 * texts say.
 */
export type OffHandRule = 'giantsBlood' | 'lordOfTheWilds' | 'instrumentsOfPower' | 'arcaneArchery';

/** What a character has of what only some have: a third weapon set, a third ring, more charm slots. */
export interface WornOptions {
  /** How many weapon sets: 2, or 3 (Master at Arms' Manifold Master). 2 by default. */
  weaponSets?: 2 | 3;
  /** The third ring (the Ritualist's Unfurled Finger). */
  thirdRing?: boolean;
  /** The charm slots the character's passives add ("+1 Charm Slot", Hunter's Talisman). 0 by default. */
  charmSlots?: number;
  /** The passives the character has that let an off hand beside a two-handed weapon. */
  offHandRules?: readonly OffHandRule[];
  /** The sockets of the runes on the body (the Martial Artist's Runic Meridians). Without it a character has none. */
  tattoos?: boolean;
  /**
   * The slots to show, by id, in place of those the game would (`shownSlots`): a planner's six charm slots and four limb
   * slots, empty or not. It shows a slot and opens none: one the character has not stays `locked`, its item not worn. An
   * id the panel lacks shows nothing.
   */
  slots?: readonly string[];
}

/** An item given for a slot that is not shown. */
export interface UnshownItem {
  slot: string;
  item: ItemInstance;
  /**
   * `not-unlocked`: a slot the character has not (a third set's, a third ring, a fourth charm slot, a limb's given an item
   * that is no limb); `not-shown`: one it
   * has that the app left out of {@link WornOptions.slots}; `no-slot`: the panel has no such slot.
   */
  reason: 'not-unlocked' | 'not-shown' | 'no-slot';
}

/** An item with its data. */
export interface WornItem {
  item: ItemInstance;
  /** Its base's data, or that of the row of the base's name it names: its class, its size in cells, its implicits. */
  base: DollItem;
  /** Its art, a DDS path (item-extractor's `icon`, a unique's own or the variant its picks take), or `null`. */
  image: string | null;
}

/** A slot shown, and what is worn in it. */
export interface WornSlot {
  id: string;
  /** The weapon set of a weapon or an off hand slot. */
  weaponSet?: 1 | 2 | 3;
  /** The item worn: the one given for the slot, where the slot takes it (`problem` is `null`). */
  worn: WornItem | null;
  /** Why the item given for the slot is not worn, or `null`. */
  problem: SlotProblem | null;
  /** A charm slot past those the character has, or another slot it has not, shown because the app asked for it. */
  locked: boolean;
  /** The set's two-handed weapon, on its empty off hand slot it leaves nothing to; `null` elsewhere. */
  ghost: WornItem | null;
  /**
   * An off hand slot that takes nothing beside its set's two-handed weapon, empty or not: no passive lets anything in
   * (a bow takes a quiver, so its off hand is not blocked). An app keeps it from being edited.
   */
  blocked: boolean;
}

/** The items a character wears, checked by the game's rules. */
export interface WornEquipment {
  /** Every slot the game would show, those of all the weapon sets, or those the app asked for, in the panel's order. */
  slots: WornSlot[];
  /** The items given for slots that are not shown, so an app can say a planned item is hidden. */
  unshown: UnshownItem[];
}

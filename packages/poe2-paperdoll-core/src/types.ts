/**
 * What paperdoll-core reads of the extractors' data, spelled out here so the package depends on none of them:
 * paperdoll-extractor's `PaperdollData`, item-extractor's `Item`, rune-extractor's `Rune` and mod-extractor's `Mod` fit
 * these shapes (a test keeps them so).
 */

import type { ItemInstance, UniqueDefinition } from '@poe2-toolkit/item-core';

/** A place on the panel, in its reference pixels from its top left. */
export interface DollBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A piece of the game's art: its DDS path, and its 4K variant's. */
export interface DollArt {
  image: string;
  image4k: string;
}

/** A slot of paperdoll-extractor's panel. */
export interface DollLayoutSlot extends DollBox {
  /** `Helm1`, `Weapon1`, `Weapon2` (the second weapon set's), `LifeFlask`, `Charm1`. */
  id: string;
  /** The items it takes, by item-extractor's `inventoryType`. */
  inventoryType: string;
  /** Narrower than `inventoryType` where the slot takes some of its items only, by `itemClass`. */
  itemClasses?: readonly string[];
  weaponSet?: 1 | 2 | 3;
  /** Drawn over an empty charm slot the belt does not open. */
  locked?: DollArt;
  /** A slot a character has only once something gives it: the third ring, the third weapon set's. */
  unlockable?: true;
  /** The slot's own frame, drawn under its item where the panel's art has none (the third ring's). */
  frame?: DollBox & DollArt;
}

/** A tab that swaps to a weapon set. */
export interface DollLayoutTab extends DollBox {
  set: 1 | 2 | 3;
  /** The panel it is on: of two weapon sets, or of three. Of two where unset. */
  sets?: 2 | 3;
  side: 'weapon' | 'offhand';
  active: DollArt;
  inactive: DollArt;
}

/** A small slot beside a weapon slot, showing the other weapon set's item. */
export interface DollLayoutOtherSetSlot extends DollBox, DollArt {
  side: 'weapon' | 'offhand';
  /** The panel it is on: of two weapon sets, or of three. Of two where unset. */
  sets?: 2 | 3;
  /** Its place in the column, 1 the top. 1 where unset. */
  place?: 1 | 2;
  /** The inside of its frame, where the item goes; the whole box where unset. */
  inside?: DollBox;
}

/** How an item's sockets sit on its art. */
export interface DollLayoutSockets {
  /** The empty socket, a UIImages sprite name. */
  ring: string;
  width: number;
  height: number;
  /** From one socket's centre to the next one's, across a row and down to the next row. */
  pitch: number;
  /** Where the sockets' centre falls from the centre of the item's art. */
  offset: { x: number; y: number };
}

/** How an item's jewel sockets are drawn: they sit on its art as its sockets do, each the ring, a jewel's fill over it. */
export interface DollLayoutJewelSockets {
  /** The empty jewel socket, drawn first: a UIImages sprite name. */
  ring: string;
  width: number;
  height: number;
  /** What a jewel shows over the ring, a UIImages sprite name, by the jewel's base (`Ruby`). */
  fills: Readonly<Record<string, string>>;
}

/** paperdoll-extractor's data: the panel. */
export interface DollLayout {
  width: number;
  height: number;
  /** The part of the panel to show; the whole panel where unset. */
  view?: DollBox;
  cell: number;
  background: DollArt;
  slots: readonly DollLayoutSlot[];
  pieces: readonly (DollBox & DollArt & { id: string })[];
  weaponSetTabs: readonly DollLayoutTab[];
  otherSetSlots: readonly DollLayoutOtherSetSlot[];
  sockets: DollLayoutSockets;
  /** The jewel sockets' art (paperdoll-extractor 0.2 on); without it an item's jewel sockets are not drawn. */
  jewelSockets?: DollLayoutJewelSockets;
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

/** An augment, as rune-extractor gives it under its name. */
export interface DollAugment {
  /** What the game shows in a socket holding it, over the ring: a UIImages sprite name; `null` where that is not known. */
  socketArtShown: string | null;
}

/** A mod, as mod-extractor gives it under its key: the range of each stat it rolls. */
export interface DollMod {
  rolls: readonly { stat: string; min: number; max: number }[];
}

/** The data a scene is built from. */
export interface PaperdollCoreData {
  layout: DollLayout;
  items: Readonly<Record<string, DollItem>>;
  augments: Readonly<Record<string, DollAugment>>;
  mods: Readonly<Record<string, DollMod>>;
  /** The uniques' definitions an app supplies (item-core's `data.uniques`): the art an option of one picks. */
  uniques?: readonly UniqueDefinition[];
}

/** The items a character wears, each by the id of the slot it is in (`Helm1`, `Weapon2`, `Charm1`). */
export type Equipment = Readonly<Partial<Record<string, ItemInstance>>>;

/** Why an item given for a slot is not drawn in it. */
export type SlotProblem =
  /** The data has no such slot, or no such base or unique. */
  | 'unknown'
  /** The slot does not take the item. */
  | 'slot'
  /** A charm slot the belt does not open. */
  | 'locked'
  /** An off hand slot beside a two-handed weapon, which leaves no off hand (a bow's quiver aside). */
  | 'blocked';

/** A socket on an item's art. */
export interface SceneSocket extends DollBox {
  /** The empty socket, drawn first: a UIImages sprite name. */
  ring: string;
  /** The augment in it, by its name, or `null` for an empty socket. */
  augment: string | null;
  /**
   * What the augment shows over the ring (rune-extractor's `socketArtShown`), or `null`: an empty socket, or an augment
   * whose socket art is not known (the four Carved idols), which shows the ring alone.
   */
  art: string | null;
}

/** A jewel socket on an item's art. */
export interface SceneJewelSocket extends DollBox {
  /** The empty jewel socket, drawn first: a UIImages sprite name. */
  ring: string;
  /** The jewel in it, an item, or `null` for an empty socket. */
  jewel: ItemInstance | null;
  /** What the jewel shows over the ring, or `null`: an empty socket, or a jewel whose fill is not known (a Time-Lost one). */
  art: string | null;
}

/** An item drawn on the panel: its art's box, its sockets over it. */
export interface SceneItem extends DollBox {
  item: ItemInstance;
  /** Its art, a DDS path (item-extractor's `icon`, a unique's own), or `null` for an item without art. */
  image: string | null;
  sockets: SceneSocket[];
  /** Its jewel sockets (Tabula Rasa's six), two to a row, row by row. */
  jewelSockets: SceneJewelSocket[];
}

/** A slot as drawn. */
export interface SceneSlot extends DollBox {
  id: string;
  /** Its own frame, drawn under the item (the third ring's), or `null`. */
  frame: (DollBox & DollArt) | null;
  item: SceneItem | null;
  /** The art drawn over a charm slot the belt does not open, or `null`. */
  locked: DollArt | null;
  /** Why the item given for the slot is not drawn, or `null`. */
  problem: SlotProblem | null;
  /**
   * The main hand's two-handed weapon, drawn dimmed in the empty off hand slot beside it as the game draws it, without
   * its sockets; `null` elsewhere, and beside a bow, whose off hand takes a quiver.
   */
  ghost: SceneItem | null;
  /**
   * An off hand slot that takes nothing beside its set's two-handed weapon, empty or not: no passive lets anything in
   * (a bow takes a quiver, so its off hand is not blocked). An app keeps it from being edited.
   */
  blocked: boolean;
}

/** A weapon set tab as drawn: its art as its set is shown or not. */
export interface SceneTab extends DollBox {
  set: 1 | 2 | 3;
  side: 'weapon' | 'offhand';
  active: boolean;
  art: DollArt;
}

/** A small slot as drawn, with another weapon set's item scaled into the inside of its frame, its sockets with it. */
export interface SceneOtherSetSlot extends DollBox, DollArt {
  side: 'weapon' | 'offhand';
  /** The slot of the set it shows: `Weapon2`, `Offhand1`. */
  slot: string;
  item: SceneItem | null;
  /** The set's two-handed weapon in its empty off hand, as in a big slot ({@link SceneSlot.ghost}). */
  ghost: SceneItem | null;
  /** As {@link SceneSlot.blocked}. */
  blocked: boolean;
}

/**
 * A passive that lets an off hand beside a two-handed weapon: Giant's Blood (a two-handed sword, axe or mace in one
 * hand, beside any off hand but a quiver, another of them too), Lord of the Wilds (a sceptre that is no unique beside a
 * talisman), Instruments of Power (a focus beside a staff), Arcane Archery (a wand beside a bow). As Path of Building
 * has them (`CalcSetup`).
 */
export type OffHandRule = 'giantsBlood' | 'lordOfTheWilds' | 'instrumentsOfPower' | 'arcaneArchery';

/** An item given for a slot the scene does not draw. */
export interface UnshownItem {
  slot: string;
  item: ItemInstance;
  /** `not-unlocked`: a slot the character has not (a third set's, a third ring); `no-slot`: the panel has no such slot. */
  reason: 'not-unlocked' | 'no-slot';
}

/** What a character has of what only some have: a third weapon set, a third ring. */
export interface SceneOptions {
  /** How many weapon sets: 2, or 3 (a Druid's). 2 by default. */
  weaponSets?: 2 | 3;
  /** The third ring (the Ritualist's Unfurled Finger). */
  thirdRing?: boolean;
  /** The passives the character has that let an off hand beside a two-handed weapon. */
  offHandRules?: readonly OffHandRule[];
}

/** The paper doll, every box in the panel's reference pixels: draw it at any size by scaling every box alike. */
export interface PaperdollScene {
  width: number;
  height: number;
  /** The part of the panel to show: its top frame down, the header's corners over it left out. */
  view: DollBox;
  background: DollArt;
  /** The weapon set shown, and how many there are. */
  weaponSet: 1 | 2 | 3;
  weaponSets: 2 | 3;
  /** The flask and charm frames, drawn over the background, under the items. */
  pieces: DollLayout['pieces'];
  /** The slots, the shown weapon set's weapon slots only. */
  slots: SceneSlot[];
  tabs: SceneTab[];
  otherSetSlots: SceneOtherSetSlot[];
  /** The items given for slots it does not draw, so an app can say a planned item is hidden. */
  unshown: UnshownItem[];
}

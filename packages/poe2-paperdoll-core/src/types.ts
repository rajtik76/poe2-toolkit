/**
 * What paperdoll-core reads of the extractors' data, spelled out here so the package depends on none of them:
 * paperdoll-extractor's `PaperdollData`, item-extractor's `Item`, rune-extractor's `Rune` and mod-extractor's `Mod` fit
 * these shapes (a test keeps them so).
 */

import type { ItemInstance } from '@poe2-toolkit/item-core';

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
  weaponSet?: 1 | 2;
  /** Drawn over an empty charm slot the belt does not open. */
  locked?: DollArt;
}

/** A tab that swaps to a weapon set. */
export interface DollLayoutTab extends DollBox {
  set: 1 | 2;
  side: 'weapon' | 'offhand';
  active: DollArt;
  inactive: DollArt;
}

/** A small slot beside a weapon slot, showing the other weapon set's item. */
export interface DollLayoutOtherSetSlot extends DollBox, DollArt {
  side: 'weapon' | 'offhand';
}

/** How an item's sockets sit on its art. */
export interface DollLayoutSockets {
  /** The empty socket, a UIImages sprite name. */
  ring: string;
  width: number;
  height: number;
  /** From one socket's centre to the next one's. */
  pitch: number;
  /** Where the row's centre falls from the centre of the item's art. */
  offset: { x: number; y: number };
}

/** paperdoll-extractor's data: the panel. */
export interface DollLayout {
  width: number;
  height: number;
  cell: number;
  background: DollArt;
  slots: readonly DollLayoutSlot[];
  pieces: readonly (DollBox & DollArt & { id: string })[];
  weaponSetTabs: readonly DollLayoutTab[];
  otherSetSlots: readonly DollLayoutOtherSetSlot[];
  sockets: DollLayoutSockets;
}

/** A base or a unique, as item-extractor gives it under its name. */
export interface DollItem {
  itemClass: string | null;
  /** The slot it goes in: `Weapon`, `Offhand`, `Helm`. `null` on a unique: its base's counts. */
  inventoryType: string | null;
  /** `ONE_HAND` on a weapon that goes in the off hand too. `null` on a unique. */
  classFlags: readonly string[] | null;
  /** Its size in cells. `null` on a unique. */
  width: number | null;
  height: number | null;
  /** Its art, a DDS path. A unique has its own. */
  icon: string | null;
  /** Its implicit mods, by mod-extractor's key. */
  implicits: readonly string[];
}

/** An augment, as rune-extractor gives it under its name. */
export interface DollAugment {
  /** What a socket holding it shows over the ring, a UIImages sprite name; `null` where the game's data names none. */
  socketArt: string | null;
  /** Its own art, a DDS path. */
  icon: string | null;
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
  | 'locked';

/** A socket on an item's art. */
export interface SceneSocket extends DollBox {
  /** The empty socket, drawn first: a UIImages sprite name. */
  ring: string;
  /** The augment in it, by its name, or `null` for an empty socket. */
  augment: string | null;
  /** What the augment shows over the ring (rune-extractor's `socketArt`), or `null`. */
  art: string | null;
  /**
   * The augment's own art (rune-extractor's `icon`, a DDS path), or `null`: what a view can draw in the ring for an
   * augment the game's data names no socket art for (`art` `null`).
   */
  icon: string | null;
}

/** An item drawn on the panel: its art's box, its sockets over it. */
export interface SceneItem extends DollBox {
  item: ItemInstance;
  /** Its art, a DDS path (item-extractor's `icon`, a unique's own), or `null` for an item without art. */
  image: string | null;
  sockets: SceneSocket[];
}

/** A slot as drawn. */
export interface SceneSlot extends DollBox {
  id: string;
  item: SceneItem | null;
  /** The art drawn over a charm slot the belt does not open, or `null`. */
  locked: DollArt | null;
  /** Why the item given for the slot is not drawn, or `null`. */
  problem: SlotProblem | null;
}

/** A weapon set tab as drawn: its art as its set is shown or not. */
export interface SceneTab extends DollBox {
  set: 1 | 2;
  side: 'weapon' | 'offhand';
  active: boolean;
  art: DollArt;
}

/** A small slot as drawn, with the other weapon set's item scaled into it, its sockets left out. */
export interface SceneOtherSetSlot extends DollBox, DollArt {
  side: 'weapon' | 'offhand';
  /** The slot of the other set it shows: `Weapon2`, `Offhand1`. */
  slot: string;
  item: SceneItem | null;
}

/** The paper doll, every box in the panel's reference pixels: draw it at any size by scaling every box alike. */
export interface PaperdollScene {
  width: number;
  height: number;
  background: DollArt;
  /** The weapon set shown. */
  weaponSet: 1 | 2;
  /** The flask and charm frames, drawn over the background, under the items. */
  pieces: DollLayout['pieces'];
  /** The slots, the shown weapon set's weapon slots only. */
  slots: SceneSlot[];
  tabs: SceneTab[];
  otherSetSlots: SceneOtherSetSlot[];
}

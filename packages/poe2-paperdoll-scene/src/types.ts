/**
 * What paperdoll-scene reads of the extractors' data beside paperdoll-core's, spelled out here so the package depends on
 * none of them: paperdoll-extractor's `PaperdollData` and rune-extractor's `Rune` fit these shapes (a test keeps them so).
 */

import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { DollAugmentRules, DollSlot, DollTattooSocket, PaperdollCoreData, SlotProblem, UnshownItem, WornOptions, WornTattoo } from '@poe2-toolkit/paperdoll-core';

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

/** A slot of paperdoll-extractor's panel: paperdoll-core's, with its place. */
export interface DollLayoutSlot extends DollSlot, DollBox {
  /** Drawn over an empty charm slot the belt does not open. */
  locked?: DollArt;
  /** The slot's own frame, drawn under its item where the panel's art has none (the third ring's). */
  frame?: DollBox & DollArt;
  /** What the slot shows for any item in it, in place of the item's own art: a limb's golden hand or foot. */
  itemArt?: DollArt;
  /** Its place while the other slot of its `inventoryType` is not shown (a limb's). */
  alone?: DollBox;
}

/** The charm slots past the third: the frame of two rows, drawn in place of the piece `Charms` once one of them is shown. */
export interface DollLayoutCharms {
  largeFrame: DollBox & DollArt & { slots: Readonly<Record<string, DollBox>> };
}

/** The button of the runes on the body: its sign, over the frame of a small button by its state; UIImages sprite names. */
export type DollTattooButton = DollBox & DollArt & { frame: { normal: DollArt; hover: DollArt; pressed: DollArt } };

/** The runes tattooed on the body: the button on the doll, the panel it opens and the sockets on the panel's art. */
export interface DollLayoutTattoos {
  button: DollTattooButton;
  panel: DollBox & DollArt;
  sockets: readonly (DollBox & DollTattooSocket)[];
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
  /** The large frame of the charms; without it (paperdoll-extractor before 5.9) there are three charm slots. */
  charms?: DollLayoutCharms;
  /** The runes on the body; without it (paperdoll-extractor before 5.9) none are drawn. */
  tattoos?: DollLayoutTattoos;
  weaponSetTabs: readonly DollLayoutTab[];
  otherSetSlots: readonly DollLayoutOtherSetSlot[];
  sockets: DollLayoutSockets;
  /** The jewel sockets' art (paperdoll-extractor 0.2 on); without it an item's jewel sockets are not drawn. */
  jewelSockets?: DollLayoutJewelSockets;
}

/** An augment, as rune-extractor gives it under its id. */
export interface DollAugment extends DollAugmentRules {
  /** The name the game shows. */
  name: string;
  /** What the game shows in a socket holding it, over the ring: a UIImages sprite name; `null` where that is not known. */
  socketArtShown: string | null;
}

/** The data a scene is built from: paperdoll-core's, with the panel's layout and the augments' art. */
export interface PaperdollSceneData extends PaperdollCoreData {
  layout: DollLayout;
  augments: Readonly<Record<string, DollAugment>>;
}

/**
 * What a character has of what only some have: a third weapon set, a third ring, an off hand beside a two-handed weapon;
 * and the slots to show, where not those the game would (`slots`).
 */
export interface SceneOptions extends WornOptions {
  /** The runes tattooed on the body, by socket in the game's order; drawn for a character that has the sockets (`tattoos`). */
  tattooedRunes?: readonly (string | null)[];
}

/** A socket on an item's art. */
export interface SceneSocket extends DollBox {
  /** The empty socket, drawn first: a UIImages sprite name. */
  ring: string;
  /** The augment in it, by its id, or `null` for an empty socket. */
  augment: string | null;
  /** Its name, its id where the data lacks it; `null` for an empty socket. */
  name: string | null;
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
  /** Its name, its id where the data lacks it; `null` for an empty socket. */
  name: string | null;
  /** What the jewel shows over the ring, or `null`: an empty socket, or a jewel whose fill is not known (a Time-Lost one). */
  art: string | null;
}

/** An item drawn on the panel: its art's box, its sockets over it. */
export interface SceneItem extends DollBox {
  item: ItemInstance;
  /** The name the game shows: its unique's, else its base's. */
  name: string;
  /** Its art, a DDS path (item-extractor's `icon`, a unique's own; a limb's the picture of its slot), or `null` for an item without art. */
  image: string | null;
  /** The 4K variant of a limb's picture, for a panel drawn large; not set on an item's own art, which has one size. */
  image4k?: string;
  sockets: SceneSocket[];
  /** Its jewel sockets (Tabula Rasa's six), two to a row, row by row. */
  jewelSockets: SceneJewelSocket[];
}

/** A socket on the body as drawn, on the panel's art, which has the empty ones. */
export interface SceneTattoo extends DollBox, WornTattoo {
  /** The rune's name, its id where the data lacks it; `null` for an empty socket. */
  name: string | null;
  /** What the rune shows in the socket (rune-extractor's `socketArtShown`), `null` for an empty socket, a rune that does not go there or one whose art is not known. */
  art: string | null;
}

/** The runes tattooed on the body: a button on the doll, and the panel it opens. */
export interface SceneTattoos {
  button: DollTattooButton;
  /** The panel. Its place, counted from the doll's top left, is the game's, left of the doll: an app may put it anywhere. */
  panel: DollBox & DollArt;
  /** The sockets, from the top left of the panel. */
  sockets: SceneTattoo[];
}

/** A slot as drawn. */
export interface SceneSlot extends DollBox {
  id: string;
  /** Its own frame, drawn under the item (the third ring's), or `null`. */
  frame: (DollBox & DollArt) | null;
  item: SceneItem | null;
  /**
   * The picture of an empty limb slot, for the view to draw dimmed; `null` elsewhere and with an item in it. The game
   * shows no empty limb slot: one is here only when the app asked for it (`options.slots`).
   */
  emptyArt: DollArt | null;
  /** The art drawn over a charm slot the belt does not open, or `null`. */
  locked: DollArt | null;
  /**
   * The character has not the slot, which is shown all the same: a charm slot past those opened, or one the app asked for
   * (`options.slots`), a third ring's among them, which has no `locked` art.
   */
  closed: boolean;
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
  /** The flask and charm frames, the charms' large one once a fourth charm slot is shown, drawn over the background, under the items. */
  pieces: DollLayout['pieces'];
  /** The slots, the shown weapon set's weapon slots only. */
  slots: SceneSlot[];
  tabs: SceneTab[];
  otherSetSlots: SceneOtherSetSlot[];
  /** The runes on the body, `null` for a character without the sockets (`options.tattoos`). */
  tattoos: SceneTattoos | null;
  /** The items given for slots it does not draw, so an app can say a planned item is hidden. */
  unshown: UnshownItem[];
}

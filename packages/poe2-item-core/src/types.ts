/**
 * What item-core reads of the extractors' data, spelled out here so the package depends on none of them:
 * item-extractor's `Item` and rune-extractor's `Rune` fit these shapes (a test keeps them so).
 */

/** The rarities an item can have, in the game's order. */
export type ItemRarity = 'normal' | 'magic' | 'rare' | 'unique';

/** A base, as item-extractor gives it under its name. */
export interface CoreBase {
  /** `ItemClasses.Id`: "Body Armour", "Crossbow". `null` for a base without a class. */
  itemClass: string | null;
  /** The class's `ItemClassFlags` by name: `WEAPON` for a martial weapon, `ARMOUR`, `JEWELLERY`. `null` on a unique. */
  classFlags: readonly string[] | null;
  /** The most augment sockets the base rolls. `null` on a unique. */
  maxSockets: number | null;
  /** The most quality the base takes; `0` for none (rings, amulets, belts). `null` on a unique. */
  maxQuality: number | null;
  /**
   * The most sockets an item of the base can have by every route the game has (an Exceptional base, corruption), never
   * more than its cells. Without it, `maxSockets`.
   */
  socketCap?: number | null;
  /**
   * The item class jewellery takes augments as, where it gains bonuses from socketed items as though it was other gear
   * (`Gloves` for a Grasping Ring). Its sockets take augments as that class's, armour.
   */
  socketsAs?: string | null;
  /** The most quality an item of the base can have by every route the game has (the Vaal Infuser, a Vaal Orb). */
  qualityCap?: number | null;
  /** The base's size in cells: an item never has more sockets than it takes. */
  width?: number | null;
  height?: number | null;
  /** The base's implicit mods by mod id, counted where an item lists no value for them. */
  implicits?: readonly string[];
  /**
   * The jewel sockets a unique has of its own (item-extractor's `jewelSockets`, on the unique's entry): Tabula Rasa's
   * six. `null` or missing for none.
   */
  jewelSockets?: CoreJewelSockets | null;
}

/** The jewel sockets a unique has of its own, as item-extractor gives them. */
export interface CoreJewelSockets {
  count: number;
  /** The jewels they take, by base name (`Ruby`); `null` for any jewel that is not unique. */
  only: readonly string[] | null;
}

/** A mod as mod-extractor gives it under its id: the stat of each roll, in order, and its range. */
export interface CoreMod {
  rolls: readonly { stat: string; min: number; max: number }[];
}

/** How many augments of a kind an item may hold, as rune-extractor gives it. */
export interface CoreAugmentLimit {
  /** The limit's row: augments of a `shared` limit with the same id are counted together. */
  id: string;
  /** Whether the limit counts a kind of augment together ("1 Ancient Augment"), else the augment alone ("1"). */
  shared: boolean;
  count: number;
  /** What the game writes after "Limited to": "1", "1 Ancient Augment". */
  label: string;
}

/** An augment (a rune, a soul core, an idol), as rune-extractor gives it under its name. */
export interface CoreAugment {
  /** Each slot its effects name ("Martial Weapon", "Helmets") to the item classes it applies to. */
  slotClasses: Readonly<Record<string, readonly string[]>>;
  /** Each slot to the item class flag it needs (`WEAPON`, `ARMOUR`), `null` for a slot of its classes alone. */
  slotFlags: Readonly<Record<string, string | null>>;
  limit: CoreAugmentLimit | null;
  /** Once socketed, it cannot be replaced. */
  socketBound: boolean;
  canSocketInUniqueItems: boolean;
  canSocketInJewellery: boolean;
  canSocketInCorruptedSanctified: boolean;
  /**
   * The stats of its effects by slot, as rune-extractor gives them: what an augment does to the item beside its lines,
   * Cadigan's Epiphany's `dummy_display_stat_rune_create_jewel_socket` on gloves. Missing for none.
   */
  effectStats?: readonly { slot: string; stats: readonly { stat: string; value: number }[] }[];
}

/** The data an item is read against: item-extractor's items and rune-extractor's augments, each by its name. */
export interface ItemCoreData {
  items: Readonly<Record<string, CoreBase>>;
  augments: Readonly<Record<string, CoreAugment>>;
}

/** A mod on the item: mod-extractor's key and one value per roll. */
export interface ItemMod {
  id: string;
  values: readonly number[];
}

/**
 * An item as a player has it. A plain object: keep it, send it, store it as JSON. A unique is given by its base, as
 * item-extractor has no base for a unique: `base` is the base's name, `unique` the unique's.
 */
export interface ItemInstance {
  /** The base's name, a key of item-extractor's data. */
  base: string;
  /** A unique's name, for a unique on that base. */
  unique?: string;
  rarity: ItemRarity;
  quality?: number;
  corrupted?: boolean;
  sanctified?: boolean;
  /** An Exceptional base: one augment socket more than the base's limit. */
  exceptional?: boolean;
  /**
   * The rolled values of the base's implicit mods (item-extractor's `implicits`), each by its mod id: a belt's "Has (1-3)
   * Charm Slots" as rolled. An implicit not listed has no value given; what that stands for is the reader's rule.
   */
  implicits?: readonly ItemMod[];
  explicits?: readonly ItemMod[];
  /**
   * The item's sockets, each empty (`null`) or holding an augment by its name, a key of rune-extractor's data. As many as
   * the item has: the base's `maxSockets` for a dropped one, more for a unique with sockets of its own or a corrupted one.
   */
  sockets: readonly (string | null)[];
  /**
   * The item's jewel sockets, each empty (`null`) or holding a jewel, itself an item (its base a jewel's: `Ruby`). As
   * many as the item has: a unique's own (Tabula Rasa's six), the one Cadigan's Epiphany makes on gloves. Missing for
   * none.
   */
  jewels?: readonly (ItemInstance | null)[];
  /**
   * The augment that destroyed the item's augment sockets to make jewel sockets (Cadigan's Epiphany, by its name): the
   * item has no augment socket since, and the jewel sockets the augment makes. Missing on any other item.
   */
  socketsDestroyedBy?: string;
}

/** Why an augment does not go in a socket of an item. */
export type SocketProblem =
  /** The item has no such socket. */
  | 'no-socket'
  /** The data has no such base or augment. */
  | 'unknown'
  /** None of the augment's slots applies to the item. */
  | 'slot'
  /** The augment does not go in a unique. */
  | 'unique'
  /** The augment does not go in a ring, an amulet or a belt. */
  | 'jewellery'
  /** The augment does not go in a corrupted or a sanctified item. */
  | 'corrupted'
  /** The item holds as many augments of its limit as it may. */
  | 'limit'
  /** The socket holds a socket-bound augment, which cannot be replaced. */
  | 'socket-bound';

/** Why a jewel does not go in a jewel socket of an item. */
export type JewelProblem =
  /** The item has no such jewel socket. */
  | 'no-socket'
  /** The data has no such base, for the item or for the jewel. */
  | 'unknown'
  /** What is given is not a jewel. */
  | 'not-jewel'
  /** The jewel is a unique: a jewel socket of an item takes none. */
  | 'unique'
  /** The item takes other jewels: "You can only Socket Ruby Jewels in this item". */
  | 'only';

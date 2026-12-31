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
  /** Whether an item of the base can be corrupted (item-extractor's `canBeCorrupted`). Without it, not checked. */
  canBeCorrupted?: boolean | null;
  /** Whether a corrupted one can be corrupted again (item-extractor's `canBeTwiceCorrupted`). Without it, not checked. */
  canBeTwiceCorrupted?: boolean | null;
  /** Whether a mod of an item of the base can be fractured (item-extractor's `canBeFractured`). Without it, not checked. */
  canBeFractured?: boolean | null;
  /** The most augment sockets the base rolls. `null` on a unique. */
  maxSockets: number | null;
  /** The most quality the base takes; `0` for none (belts). `null` on a unique. */
  maxQuality: number | null;
  /**
   * The jewel sockets the base comes with (item-extractor's `jewelSockets`): a Bejewelled base's one, in place of an
   * augment socket. Without it, none.
   */
  jewelSockets?: number | null;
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
  /** `unique` on a unique's entry (item-extractor's `rarity`): what a definition's `unique` must name. */
  rarity?: 'normal' | 'unique';
  /** Who made a unique (item-extractor's `origin`): only one of the `Vaal` holds Vaal unique modifiers. */
  origin?: { id?: string } | null;
  /** A unique's art variants (item-extractor's `variants`), which an option of its definition picks by index. */
  variants?: readonly unknown[] | null;
  /** The mods' domain it rolls in (item-extractor's `modDomain`): an explicit of another does not go on it. */
  modDomain?: string | null;
  /** Its domain's number (item-extractor's `modDomainId`): what an explicit's domain is matched by where it has one. */
  modDomainId?: number | null;
  /** Its tags, which a mod's spawn weights read (item-extractor's `tags`). */
  tags?: readonly string[];
  /** The rarities it can have (item-extractor's `rarities`): no rare flask. */
  rarities?: readonly string[] | null;
  /**
   * The rows of its name, each a base of its own (item-extractor's `baseVariants`): Two-Stone Ring's three pairs of
   * resistances, Shrine Sceptre's three Purities. An item names its row by `ItemInstance.baseVariant`.
   */
  baseVariants?: readonly CoreBaseVariant[] | null;
}

/** One row of a base's name, a base of its own: what an item names by `ItemInstance.baseVariant`. */
export type CoreBaseVariant = CoreBase & {
  /** The row's id (`FourSceptre6b`). */
  id: string;
  /** Only a unique is on it (Shrine Sceptre's Impurity). */
  uniqueOnly?: boolean;
};

/** Which mods of its item something raises: a value of a mod (mod-extractor's `ModRaise`), a kind of quality (item-extractor's `QualityType`). */
export interface ModRaise {
  /** Those with any of these tags; every one where there are none. */
  tags: readonly string[];
  implicits: boolean;
  explicits: boolean;
  /** Only the prefixes or only the suffixes. */
  generationType?: 'Prefix' | 'Suffix';
}

/** What of a mod says what it raises and what raises it. */
export interface RaisableMod {
  rolls: readonly { raises?: ModRaise }[];
  generationType?: string | null;
  tagIds?: readonly string[];
}

/** A mod as mod-extractor gives it under its id: the stat of each roll, in order, and its range. */
export interface CoreMod {
  /** `passive`: the value is a passive's skill id (mod-extractor's), 0 for none picked. */
  rolls: readonly {
    stat: string;
    min: number;
    max: number;
    passive?: true;
    /** `false` for a value the game never scales: nothing raises it. */
    scalable?: false;
    /** The other mods of the item its value raises, in percent. */
    raises?: ModRaise;
  }[];
  /** `Prefix`, `Suffix` or another (mod-extractor's): what some of `raises` ask for. */
  generationType?: string | null;
  /** The passives in a jewel's radius that get its stats (mod-extractor's), in place of the character. */
  radiusPassives?: 'small' | 'notable';
  /** On a modifier of Fists of Stone, the ordinary one it takes the place of (mod-extractor's), `null` for none. */
  transformedFrom?: string | null;
  /** Its tags by id (mod-extractor's): what tells a Vaal unique modifier (without them, none is one) and what raises its values. */
  tagIds?: readonly string[];
}

/** A stat an augment gives, with its raw value. */
export interface AugmentStat {
  stat: string;
  value: number;
  /** `false` for a value the game never scales (rune-extractor's): no effect of socketed augments raises it. */
  scalable?: false;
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
  /** Its kind, rune-extractor's `type`: `Rune`, `Soul Core`, `Idol`; what an item that takes one kind reads. */
  type?: string | null;
  /**
   * The stat of an item that raises the effect of its augments of this kind (rune-extractor's): `local_rune_effect_+%`.
   * Without it, only what raises every kind does.
   */
  effectStat?: string | null;
  /**
   * The stats of its effects by slot, as rune-extractor gives them: what an augment does to the item beside its lines,
   * Cadigan's Epiphany's `dummy_display_stat_rune_create_jewel_socket` on gloves. Missing for none.
   */
  effectStats?: readonly { slot: string; stats: readonly AugmentStat[] }[];
  /**
   * The tags it gives the item it is socketed in, by slot, as rune-extractor gives them (`itemTags`): a warping rune's
   * `soul` on a body armour. Missing for none.
   */
  itemTags?: readonly { slot: string; tags: readonly string[] }[];
}

/** A kind of quality a Catalyst gives, item-extractor's `qualityTypes` under their key. */
export interface CoreQualityType {
  /** The item classes that take it: rings and amulets, or jewels. */
  itemClasses: readonly string[];
}

/** The data an item is read against: item-extractor's items by name and rune-extractor's augments by the game's id. */
export interface ItemCoreData {
  items: Readonly<Record<string, CoreBase>>;
  augments: Readonly<Record<string, CoreAugment>>;
  /** mod-extractor's mods: what an item's mods add or set (sockets, quality, the jewels it takes). */
  mods?: Readonly<Record<string, CoreMod>>;
  /** The uniques' definitions an app supplies, each under the key item-extractor's `uniqueList` gives. */
  uniques?: readonly UniqueDefinition[];
  /** gem-extractor's gems by their key: what a definition's `skill` line must name. Without it, any key passes. */
  gems?: Readonly<Record<string, unknown>>;
  /** item-extractor's `qualityTypes`: the kinds of quality an item's `qualityType` names. */
  qualityTypes?: Readonly<Record<string, CoreQualityType>>;
}

/**
 * What the game's data lacks of one unique, as an app supplies it (from Path of Building, a trade site): its base, its
 * mods by mod-extractor's id, its sockets and the choices it offers. The toolkit ships none.
 */
export interface UniqueDefinition {
  /** The unique's key: its name in item-extractor's data and `uniqueList` (the name the game shows). */
  unique: string;
  /** item-extractor's key of its base. */
  base: string;
  /** How many augment sockets it has; its base's at most without. */
  sockets?: number;
  /** How many jewel sockets it has (Tabula Rasa's six), in place of its augment sockets unless `sockets` says. */
  jewelSockets?: number;
  implicits?: readonly UniqueModLine[];
  explicits: readonly UniqueModLine[];
  /** The choices the unique offers, each picking one of its options (Atziri's Splendour: its slot, its defence). */
  choices?: readonly UniqueChoice[];
  /** The row of its base it is on, by its id in the base's `baseVariants` (Palm of the Dreamer's Shrine Sceptre grants Impurity). */
  baseVariant?: string;
}

/**
 * A line of a unique: one of mod-extractor's mods, a text no mod of the data has, or a skill it grants that no mod of
 * the data gives. One of `id`, `text` and `skill`.
 */
export interface UniqueModLine {
  /** mod-extractor's id. */
  id?: string;
  /** A line no mod of the data has: shown, never summed. */
  text?: string;
  /**
   * A skill the unique grants that no mod of the data gives (Grasp of Undeath's Mana Drain), by its gem's key in
   * gem-extractor's data (`Metadata/Items/Gem/SkillGemManaDrain`): a "Grants Skill" line, as a base's skill has; in place of its base's
   * skills where the definition has implicits of its own, beside them where it keeps its base's.
   */
  skill?: string;
  /** Ranges other than the mod's own, one `[min, max]` per roll (Path of Building's `[40,80]`). */
  rolls?: readonly (readonly [number, number])[];
  /** Only with these options picked: a choice's id to the ids of its options that bring the line. */
  when?: Readonly<Record<string, readonly string[]>>;
}

/** A choice a unique offers: Grand Spectrum's jewel, Atziri's Splendour's defence. */
export interface UniqueChoice {
  id: string;
  label: string;
  options: readonly UniqueOption[];
}

/** One option of a choice. */
export interface UniqueOption {
  id: string;
  label: string;
  /** The base it puts the unique on, in place of the definition's (Grand Spectrum's Emerald). */
  base?: string;
  /** Its art: an index into item-extractor's `variants` of the unique. */
  variant?: number;
  /** The row of the base it puts the unique on, in place of the definition's (Guiding Palm's Cold: Purity of Ice). */
  baseVariant?: string;
}

/** The options picked: a choice's id to the id of its option. */
export type UniquePicks = Readonly<Record<string, string>>;

/** A mod on the item: mod-extractor's key and one value per roll. */
export interface ItemMod {
  id: string;
  values: readonly number[];
}

/** What an item knows of an explicit mod on it, and no data does. */
export interface ModMarks {
  /** Locked on the item for good. The item's level requirement counts two fifths of its level, not four. */
  fractured?: boolean;
  /** One a currency or a crafting guaranteed. An item has one, two with Astrid's Creativity (`craftedLimit`). */
  crafted?: boolean;
  /**
   * One a desecration revealed. It may be any mod of the base's: Eagle Spire's "Gain 46% of Damage as Extra Cold Damage" is
   * a staff's usual one. A mod of the desecrated pool (mod-extractor's `desecrated`) is one without the mark.
   */
  desecrated?: boolean;
}

/** An explicit mod on the item, with its marks. An implicit and an enchantment have none. */
export interface ExplicitMod extends ItemMod, ModMarks {}

/**
 * An item as a player has it. A plain object: keep it, send it, store it as JSON. A unique is given by its base, as
 * item-extractor has no base for a unique: `base` is the base's name, `unique` the unique's.
 */
export interface ItemInstance {
  /** The base's name, a key of item-extractor's data. */
  base: string;
  /**
   * The row of the base's name the item is, by its id in the base's `baseVariants` (a Shrine Sceptre that grants Purity
   * of Ice): what it is read as in place of the base. Missing for the base itself, the first row.
   */
  baseVariant?: string;
  /** A unique's name, for a unique on that base. */
  unique?: string;
  rarity: ItemRarity;
  /** The item level: no mod of a higher level is on it. */
  itemLevel?: number;
  quality?: number;
  /**
   * The kind of its quality, a key of item-extractor's `qualityTypes` (`JewelleryQualityMana`): what a Catalyst gave a
   * ring, an amulet or a jewel. Only with a `quality`. The mods' values are as rolled: the quality is on top of them.
   */
  qualityType?: string;
  corrupted?: boolean;
  /** Corrupted a second time (an Architect's Orb's), beside `corrupted`. No other part tells it: it may have one enchantment. */
  twiceCorrupted?: boolean;
  sanctified?: boolean;
  /** A copy (a Mirror of Kalandra's, or found as one), which most crafting leaves alone. */
  mirrored?: boolean;
  /**
   * Under Hinekora's Lock, which any change of the item removes: `socket`, `unsocket`, `socketJewel` and `unsocketJewel`
   * do. The `with...` functions put an item together and keep it; an app that changes a field itself takes it off.
   */
  hinekorasLock?: boolean;
  /** A unique in its foil version, which the game frames apart. */
  foil?: boolean;
  /** An Exceptional base: one augment socket more than the base's limit. */
  exceptional?: boolean;
  /**
   * The rolled values of the base's implicit mods (item-extractor's `implicits`), each by its mod id: a belt's "Has (1-3)
   * Charm Slots" as rolled. An implicit not listed has no value given; what that stands for is the reader's rule.
   */
  implicits?: readonly ItemMod[];
  explicits?: readonly ExplicitMod[];
  /**
   * Its enchantments, which the game shows apart from its other mods: what a corruption put on it (`CorruptionIncreasedSpirit1`)
   * and the notable an amulet is instilled with (`GrantedPassive`, its value the notable's skill id).
   */
  enchants?: readonly ItemMod[];
  /**
   * The item's sockets, each empty (`null`) or holding an augment by its id, a key of rune-extractor's data. As many as
   * the item has: the base's `maxSockets` for a dropped one, more for a unique with sockets of its own or a corrupted one.
   */
  sockets: readonly (string | null)[];
  /**
   * The item's jewel sockets, each empty (`null`) or holding a jewel, itself an item (its base a jewel's: `Ruby`). As
   * many as the item has: a unique's own (Tabula Rasa's six), the one Cadigan's Epiphany makes on gloves. Missing for
   * none.
   */
  jewels?: readonly (ItemInstance | null)[];
  /** A unique's options, as picked for it by `newUnique` (each choice of its definition to one of its options). */
  picks?: UniquePicks;
  /**
   * The augment that destroyed the item's augment sockets to make jewel sockets (Cadigan's Epiphany, by its id): the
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
  /** The item's mods let in another kind of augment ("Only Soul Cores can be Socketed in this item"). */
  | 'only'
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

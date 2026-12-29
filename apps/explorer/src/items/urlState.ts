/** An item's rarity in the items sheet: a base as it drops, or made magic or rare with the mods picked. */
export type ItemRarity = 'normal' | 'magic' | 'rare';

/** What an item knows of a mod on it, as item-core's `ItemMod` has it; none for a mod without a mark. */
export const MARKS = {
  fractured: { fractured: true },
  crafted: { crafted: true },
  'fractured-crafted': { fractured: true, crafted: true },
  desecrated: { desecrated: true },
} as const;

export type Mark = keyof typeof MARKS;

/** A mod put on the item, by its key in mods.json, with the value of each of its rolls and its marks. */
export interface PickedMod {
  id: string;
  values: number[];
  fractured?: boolean;
  crafted?: boolean;
  desecrated?: boolean;
}

/** The mark of a mod; null for none. */
export function markOf({ fractured = false, crafted = false, desecrated = false }: PickedMod): Mark | null {
  const marks = Object.entries({ fractured, crafted, desecrated }).flatMap(([mark, on]) => (on ? [mark] : []));

  return marks.length === 0 ? null : (marks.join('-') as Mark);
}

/** The mod with a mark in place of its own, or with none. */
export function withMark({ id, values }: PickedMod, mark: Mark | null): PickedMod {
  return { id, values, ...(mark !== null && MARKS[mark]) };
}

/**
 * What the items sheet shows: an item by its name (none: the grid), and for a base the item made of it: its rarity, the
 * mods put on it, its item level, the game's advanced view or not, and its quality.
 */
export interface ItemsPick {
  item: string | null;
  /** The row of the base's name it is (item-extractor's `baseVariants`, by its id); null for the base itself. */
  baseVariant: string | null;
  rarity: ItemRarity;
  mods: PickedMod[];
  itemLevel: number;
  advanced: boolean;
  quality: number;
  /** The kind of the quality a Catalyst gives, a key of item-extractor's `qualityTypes`; null for a plain one. */
  qualityType: string | null;
  /** The corruption's mod on the item, by its key in mods.json: it makes the item corrupted. Null for none. */
  enchant: string | null;
  /** Corrupted a second time: with a corruption's mod only. */
  twiceCorrupted: boolean;
  /** The notable an amulet is instilled with, by its skill id; null for none. */
  notable: number | null;
  mirrored: boolean;
  /** Under Hinekora's Lock. */
  hinekorasLock: boolean;
  /** A unique's foil version. */
  foil: boolean;
  /** The augments in the item's sockets by name, each socket in order, `null` for an empty one. */
  sockets: (string | null)[];
  /** The jewels in the item's jewel sockets by their base's name, each socket in order, `null` for an empty one. */
  jewels: (string | null)[];
  /** A unique's options picked: a choice of its definition to one of its options. */
  picks: Record<string, string>;
  /** The Vaal unique modifiers on a unique, each under the key of its own modifier it replaced. */
  vaal: Record<string, string>;
}

/** The highest item level the game gives: a link's above it is not read. */
const MAX_ITEM_LEVEL = 100;

/** The item level an item opens at: one every mod of the game's data rolls at. */
export const DEFAULT_ITEM_LEVEL = 82;

export const NO_ITEM: ItemsPick = { item: null, baseVariant: null, rarity: 'normal', mods: [], itemLevel: DEFAULT_ITEM_LEVEL, advanced: false, quality: 0, qualityType: null, enchant: null, twiceCorrupted: false, notable: null, mirrored: false, hinekorasLock: false, foil: false, sockets: [], jewels: [], picks: {}, vaal: {} };

const ITEM_PARAM = 'item';
/** The row of the base's name: `FourSceptre6b`. */
const VARIANT_PARAM = 'variant';
const RARITY_PARAM = 'rarity';
/** One per mod: `IncreasedMana1:11`, a mod of two rolls `AddedFire3:5/9`, a marked one `IncreasedMana1:11:fractured`. */
const MOD_PARAM = 'mod';
const LEVEL_PARAM = 'ilvl';
const ALT_PARAM = 'alt';
const QUALITY_PARAM = 'quality';
/** The kind of the quality: `JewelleryQualityMana`. */
const QUALITY_TYPE_PARAM = 'kind';
/** A corruption's mod: `CorruptionIncreasedSpirit1`. */
const ENCHANT_PARAM = 'enchant';
/** `1` on an item corrupted a second time. */
const TWICE_PARAM = 'twice';
/** An instilled notable's skill id: `57190`. */
const NOTABLE_PARAM = 'notable';
const MIRRORED_PARAM = 'mirrored';
const LOCK_PARAM = 'lock';
const FOIL_PARAM = 'foil';
/** One per socket, in order: an augment's name, or nothing for an empty one. */
const SOCKET_PARAM = 'socket';
/** One per jewel socket, in order: a jewel's base, or nothing for an empty one. */
const JEWEL_PARAM = 'jewel';
/** One per choice of a unique: `defence:energyShield`. */
const PICK_PARAM = 'pick';
/** One per Vaal unique modifier: `UniqueIntelligence11:UniqueMutatedVaalEnergyShieldRecoveryRate`, the replaced one first. */
const VAAL_PARAM = 'vaal';
const PARAMS = [ITEM_PARAM, VARIANT_PARAM, RARITY_PARAM, MOD_PARAM, LEVEL_PARAM, ALT_PARAM, QUALITY_PARAM, QUALITY_TYPE_PARAM, ENCHANT_PARAM, TWICE_PARAM, NOTABLE_PARAM, MIRRORED_PARAM, LOCK_PARAM, FOIL_PARAM, SOCKET_PARAM, JEWEL_PARAM, PICK_PARAM, VAAL_PARAM];

const WHOLE = /^[1-9]\d*$/;

/** A mod from its parameter: its key, its values, each a whole number (a negative one too), and its mark; null for anything else. */
function readMod(param: string): PickedMod | null {
  const mark = (Object.keys(MARKS) as Mark[]).find((name) => param.endsWith(`:${name}`)) ?? null;
  const value = mark === null ? param : param.slice(0, -mark.length - 1);
  const at = value.lastIndexOf(':');
  const values = at > 0 ? value.slice(at + 1).split('/') : [];

  if (at <= 0 || !values.every((entry) => /^-?\d+$/.test(entry))) {
    return null;
  }

  return withMark({ id: value.slice(0, at), values: values.map(Number) }, mark);
}

/** The `key:value` pairs of a parameter given once for each; one without either is left out. */
function readPairs(params: URLSearchParams, name: string): Record<string, string> {
  return Object.fromEntries(
    params.getAll(name).flatMap((value) => {
      const at = value.indexOf(':');

      return at > 0 && at < value.length - 1 ? [[value.slice(0, at), value.slice(at + 1)]] : [];
    }),
  );
}

/**
 * The pick in a query string (`?item=Withered%20Wand&rarity=rare&mod=IncreasedMana1:11&ilvl=78&alt=1&quality=20`);
 * no item for none. A normal item has no mods; a value that does not read is left out.
 */
export function readItemsPick(search: string): ItemsPick {
  const params = new URLSearchParams(search);
  const rarity = params.get(RARITY_PARAM);
  const shownRarity: ItemRarity = rarity === 'magic' || rarity === 'rare' ? rarity : 'normal';
  const level = params.get(LEVEL_PARAM);
  const quality = params.get(QUALITY_PARAM);
  const notable = params.get(NOTABLE_PARAM);

  return {
    item: params.get(ITEM_PARAM) || null,
    baseVariant: params.get(VARIANT_PARAM) || null,
    rarity: shownRarity,
    mods: shownRarity === 'normal' ? [] : params.getAll(MOD_PARAM).flatMap((value) => readMod(value) ?? []),
    itemLevel: level !== null && WHOLE.test(level) && Number(level) <= MAX_ITEM_LEVEL ? Number(level) : DEFAULT_ITEM_LEVEL,
    advanced: params.get(ALT_PARAM) === '1',
    quality: quality !== null && WHOLE.test(quality) ? Number(quality) : 0,
    qualityType: params.get(QUALITY_TYPE_PARAM) || null,
    enchant: params.get(ENCHANT_PARAM) || null,
    twiceCorrupted: Boolean(params.get(ENCHANT_PARAM)) && params.get(TWICE_PARAM) === '1',
    notable: notable !== null && WHOLE.test(notable) ? Number(notable) : null,
    mirrored: params.get(MIRRORED_PARAM) === '1',
    hinekorasLock: params.get(LOCK_PARAM) === '1',
    foil: params.get(FOIL_PARAM) === '1',
    sockets: params.getAll(SOCKET_PARAM).map((name) => name || null),
    jewels: params.getAll(JEWEL_PARAM).map((name) => name || null),
    picks: readPairs(params, PICK_PARAM),
    vaal: readPairs(params, VAAL_PARAM),
  };
}

/** The URL with the pick set: no item drops every parameter of it, a default drops its own. Other parameters stay. */
export function withItemsPick(href: string, pick: ItemsPick): string {
  const url = new URL(href);

  for (const param of PARAMS) {
    url.searchParams.delete(param);
  }

  if (pick.item === null) {
    return url.toString();
  }

  url.searchParams.set(ITEM_PARAM, pick.item);

  if (pick.baseVariant !== null) {
    url.searchParams.set(VARIANT_PARAM, pick.baseVariant);
  }

  if (pick.rarity !== 'normal') {
    url.searchParams.set(RARITY_PARAM, pick.rarity);

    for (const mod of pick.mods) {
      const mark = markOf(mod);

      url.searchParams.append(MOD_PARAM, `${mod.id}:${mod.values.join('/')}${mark === null ? '' : `:${mark}`}`);
    }
  }

  if (pick.itemLevel !== DEFAULT_ITEM_LEVEL) {
    url.searchParams.set(LEVEL_PARAM, String(pick.itemLevel));
  }

  if (pick.advanced) {
    url.searchParams.set(ALT_PARAM, '1');
  }

  if (pick.quality > 0) {
    url.searchParams.set(QUALITY_PARAM, String(pick.quality));

    if (pick.qualityType !== null) {
      url.searchParams.set(QUALITY_TYPE_PARAM, pick.qualityType);
    }
  }

  if (pick.enchant !== null) {
    url.searchParams.set(ENCHANT_PARAM, pick.enchant);

    if (pick.twiceCorrupted) {
      url.searchParams.set(TWICE_PARAM, '1');
    }
  }

  if (pick.notable !== null) {
    url.searchParams.set(NOTABLE_PARAM, String(pick.notable));
  }

  if (pick.mirrored) {
    url.searchParams.set(MIRRORED_PARAM, '1');
  }

  if (pick.hinekorasLock) {
    url.searchParams.set(LOCK_PARAM, '1');
  }

  if (pick.foil) {
    url.searchParams.set(FOIL_PARAM, '1');
  }

  // Empty sockets alone say nothing the item does not.
  if (pick.sockets.some((name) => name !== null)) {
    for (const name of pick.sockets) {
      url.searchParams.append(SOCKET_PARAM, name ?? '');
    }
  }

  for (const [choice, option] of Object.entries(pick.picks)) {
    url.searchParams.append(PICK_PARAM, `${choice}:${option}`);
  }

  for (const [own, vaal] of Object.entries(pick.vaal)) {
    url.searchParams.append(VAAL_PARAM, `${own}:${vaal}`);
  }

  if (pick.jewels.some((name) => name !== null)) {
    for (const name of pick.jewels) {
      url.searchParams.append(JEWEL_PARAM, name ?? '');
    }
  }

  return url.toString();
}

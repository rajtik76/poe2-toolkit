import { readSelectedNode, withSelectedNode } from '../tree/urlState';

/**
 * What the tooltips sheet shows: a passive node's tooltip, a gem's (at a level, or over its levels, at a quality, corrupted), an augment's (a
 * rune, soul core or idol, by its id), an item's (a base or a unique, by its id, in the game's advanced view or not,
 * at a quality) or a keyword popup.
 */
export type TooltipPick =
  | { kind: 'node'; skill: number }
  | { kind: 'keyword'; id: string }
  | ({ kind: 'gem'; key: string; level: number | null } & GemOptions)
  | { kind: 'augment'; id: string; socketed: boolean; bonded: boolean; slot: string | null }
  | { kind: 'item'; id: string; advanced: boolean; quality: number; /** The tooltip says what is wrong with its input. */ showProblems?: true };

/** What a gem a player has adds to its tooltip; each absent as the sheet starts. */
export interface GemOptions {
  /** In percent; absent shows the bonus from 0 to 20. */
  quality?: number;
  /** A corrupted gem, and the levels it changed. */
  corruption?: Corruption;
  /** Corrupted a second time: a corrupted gem only. */
  twiceCorrupted?: true;
  /** The levels the character's modifiers add, over one level alone. */
  globalLevels?: number;
  /** The game's advanced view. */
  advanced?: true;
}

export type Corruption = 0 | 1 | -1;

/** The pick's id in its own list: the skill id, the keyword's id, the gem's key, the augment's or the item's id. */
export function pickId(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return String(pick.skill);
    case 'keyword':
    case 'augment':
    case 'item':
      return pick.id;
    default:
      return pick.key;
  }
}

const KEYWORD_PARAM = 'keyword';
const GEM_PARAM = 'gem';
const LEVEL_PARAM = 'level';
const AUGMENT_PARAM = 'augment';
/** An augment's options, `1` when on: shown as in an item's socket, with its bonded effects. */
const SOCKETED_PARAM = 'socketed';
const BONDED_PARAM = 'bonded';
/** The slot of the item a socketed augment is in: only its lines show. */
const SLOT_PARAM = 'slot';
const ITEM_PARAM = 'item';
/** An item's options: `alt=1` for the game's advanced view, `quality=20` for its quality in percent. */
const ALT_PARAM = 'alt';
const QUALITY_PARAM = 'quality';
/** `1` where an item's tooltip shows the problems of its input. */
const PROBLEMS_PARAM = 'problems';
/** A gem's corruption: `0` corrupted alone, `1` a level more, `-1` a level fewer. A change of level needs a level. */
const CORRUPTION_PARAM = 'corruption';
/** `1` on a gem corrupted a second time. */
const TWICE_PARAM = 'twice';
/** The levels the character's modifiers add to a gem at a level: `3`. */
const GLOBAL_PARAM = 'global';
const CORRUPTIONS: Readonly<Record<string, Corruption>> = { 0: 0, 1: 1, '-1': -1 };

/**
 * The pick from a query string: `?keyword=Ignite`, `?item=Metadata/Items/Belts/FourBelt9&alt=1&quality=20`, `?augment=Metadata/Items/SoulCores/RuneFire&bonded=1`,
 * `?gem=Metadata/Items/Gems/SkillGemArc&level=18&quality=20&corruption=-1&global=3&alt=1`, else `?node=52847`; or none.
 */
export function readTooltipPick(search: string): TooltipPick | null {
  const params = new URLSearchParams(search);
  const keyword = params.get(KEYWORD_PARAM);

  if (keyword) {
    return { kind: 'keyword', id: keyword };
  }

  const item = params.get(ITEM_PARAM);

  if (item) {
    const quality = params.get(QUALITY_PARAM);

    return {
      kind: 'item',
      id: item,
      advanced: params.get(ALT_PARAM) === '1',
      quality: quality !== null && /^[1-9]\d*$/.test(quality) ? Number(quality) : 0,
      ...(params.get(PROBLEMS_PARAM) === '1' && { showProblems: true }),
    };
  }

  const augment = params.get(AUGMENT_PARAM);

  if (augment) {
    const socketed = params.get(SOCKETED_PARAM) === '1';

    return { kind: 'augment', id: augment, socketed, bonded: params.get(BONDED_PARAM) === '1', slot: socketed ? params.get(SLOT_PARAM) || null : null };
  }

  const gem = params.get(GEM_PARAM);

  if (gem) {
    const asked = params.get(LEVEL_PARAM);
    const level = asked !== null && /^[1-9]\d*$/.test(asked) ? Number(asked) : null;
    const quality = params.get(QUALITY_PARAM);
    const global = params.get(GLOBAL_PARAM);
    const named = params.get(CORRUPTION_PARAM);
    const corruption = named !== null && Object.hasOwn(CORRUPTIONS, named) ? CORRUPTIONS[named]! : null;

    return {
      kind: 'gem',
      key: gem,
      level,
      ...(quality !== null && /^\d+$/.test(quality) && { quality: Number(quality) }),
      ...(corruption !== null && { corruption: level === null ? 0 : corruption, ...(params.get(TWICE_PARAM) === '1' && { twiceCorrupted: true }) }),
      ...(level !== null && global !== null && /^[1-9]\d*$/.test(global) && { globalLevels: Number(global) }),
      ...(params.get(ALT_PARAM) === '1' && { advanced: true }),
    };
  }

  const skill = readSelectedNode(search);

  return skill === null ? null : { kind: 'node', skill };
}

/** The URL with the pick set (the other kind's parameter dropped), or both dropped for none. */
export function withTooltipPick(href: string, pick: TooltipPick | null): string {
  const url = new URL(withSelectedNode(href, pick?.kind === 'node' ? pick.skill : null));

  for (const param of [KEYWORD_PARAM, GEM_PARAM, LEVEL_PARAM, AUGMENT_PARAM, SOCKETED_PARAM, BONDED_PARAM, SLOT_PARAM, ITEM_PARAM, ALT_PARAM, QUALITY_PARAM, PROBLEMS_PARAM, CORRUPTION_PARAM, TWICE_PARAM, GLOBAL_PARAM]) {
    url.searchParams.delete(param);
  }

  if (pick?.kind === 'keyword') {
    url.searchParams.set(KEYWORD_PARAM, pick.id);
  }

  if (pick?.kind === 'augment') {
    url.searchParams.set(AUGMENT_PARAM, pick.id);

    for (const [param, on] of [[SOCKETED_PARAM, pick.socketed], [BONDED_PARAM, pick.bonded]] as const) {
      if (on) {
        url.searchParams.set(param, '1');
      }
    }

    if (pick.socketed && pick.slot !== null) {
      url.searchParams.set(SLOT_PARAM, pick.slot);
    }
  }

  if (pick?.kind === 'item') {
    url.searchParams.set(ITEM_PARAM, pick.id);

    if (pick.advanced) {
      url.searchParams.set(ALT_PARAM, '1');
    }

    if (pick.quality > 0) {
      url.searchParams.set(QUALITY_PARAM, String(pick.quality));
    }

    if (pick.showProblems) {
      url.searchParams.set(PROBLEMS_PARAM, '1');
    }
  }

  if (pick?.kind === 'gem') {
    url.searchParams.set(GEM_PARAM, pick.key);

    if (pick.level !== null) {
      url.searchParams.set(LEVEL_PARAM, String(pick.level));
    }

    if (pick.quality !== undefined) {
      url.searchParams.set(QUALITY_PARAM, String(pick.quality));
    }

    if (pick.corruption !== undefined) {
      url.searchParams.set(CORRUPTION_PARAM, String(pick.corruption));
    }

    if (pick.twiceCorrupted) {
      url.searchParams.set(TWICE_PARAM, '1');
    }

    if (pick.globalLevels !== undefined) {
      url.searchParams.set(GLOBAL_PARAM, String(pick.globalLevels));
    }

    if (pick.advanced) {
      url.searchParams.set(ALT_PARAM, '1');
    }
  }

  return url.toString();
}

/** The tooltips sheet's link to a node's tooltip, from another sheet. */
export function nodeTooltipHref(skill: number): string {
  return `./?sheet=tooltips&node=${skill}`;
}

import { readSelectedNode, withSelectedNode } from '../tree/urlState';

/**
 * What the tooltips sheet shows: a passive node's tooltip, a gem's (at a level, or over its levels), an augment's (a
 * rune, soul core or idol, by its name), an item's (a base or a unique, by its name, in the game's advanced view or not,
 * at a quality) or a keyword popup.
 */
export type TooltipPick =
  | { kind: 'node'; skill: number }
  | { kind: 'keyword'; id: string }
  | { kind: 'gem'; key: string; level: number | null }
  | { kind: 'augment'; name: string; socketed: boolean; bonded: boolean; slot: string | null }
  | { kind: 'item'; name: string; advanced: boolean; quality: number };

/** The pick's id in its own list: the skill id, the keyword's id, the gem's key or the augment's name. */
export function pickId(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return String(pick.skill);
    case 'keyword':
      return pick.id;
    case 'augment':
    case 'item':
      return pick.name;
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

/**
 * The pick from a query string: `?keyword=Ignite`, `?item=Heavy%20Belt&alt=1&quality=20`, `?augment=Desert%20Rune&bonded=1`,
 * `?gem=SkillGemArc&level=5`, else `?node=52847`; or none.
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

    return { kind: 'item', name: item, advanced: params.get(ALT_PARAM) === '1', quality: quality !== null && /^[1-9]\d*$/.test(quality) ? Number(quality) : 0 };
  }

  const augment = params.get(AUGMENT_PARAM);

  if (augment) {
    const socketed = params.get(SOCKETED_PARAM) === '1';

    return { kind: 'augment', name: augment, socketed, bonded: params.get(BONDED_PARAM) === '1', slot: socketed ? params.get(SLOT_PARAM) || null : null };
  }

  const gem = params.get(GEM_PARAM);

  if (gem) {
    const level = params.get(LEVEL_PARAM);

    return { kind: 'gem', key: gem, level: level !== null && /^[1-9]\d*$/.test(level) ? Number(level) : null };
  }

  const skill = readSelectedNode(search);

  return skill === null ? null : { kind: 'node', skill };
}

/** The URL with the pick set (the other kind's parameter dropped), or both dropped for none. */
export function withTooltipPick(href: string, pick: TooltipPick | null): string {
  const url = new URL(withSelectedNode(href, pick?.kind === 'node' ? pick.skill : null));

  for (const param of [KEYWORD_PARAM, GEM_PARAM, LEVEL_PARAM, AUGMENT_PARAM, SOCKETED_PARAM, BONDED_PARAM, SLOT_PARAM, ITEM_PARAM, ALT_PARAM, QUALITY_PARAM]) {
    url.searchParams.delete(param);
  }

  if (pick?.kind === 'keyword') {
    url.searchParams.set(KEYWORD_PARAM, pick.id);
  }

  if (pick?.kind === 'augment') {
    url.searchParams.set(AUGMENT_PARAM, pick.name);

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
    url.searchParams.set(ITEM_PARAM, pick.name);

    if (pick.advanced) {
      url.searchParams.set(ALT_PARAM, '1');
    }

    if (pick.quality > 0) {
      url.searchParams.set(QUALITY_PARAM, String(pick.quality));
    }
  }

  if (pick?.kind === 'gem') {
    url.searchParams.set(GEM_PARAM, pick.key);

    if (pick.level !== null) {
      url.searchParams.set(LEVEL_PARAM, String(pick.level));
    }
  }

  return url.toString();
}

/** The tooltips sheet's link to a node's tooltip, from another sheet. */
export function nodeTooltipHref(skill: number): string {
  return `./?sheet=tooltips&node=${skill}`;
}

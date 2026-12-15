import { readSelectedNode, withSelectedNode } from '../tree/urlState';

/**
 * What the tooltips sheet shows: a passive node's tooltip, a gem's (at a level, or over its levels), an augment's (a
 * rune, soul core or idol, by its name) or a keyword popup.
 */
export type TooltipPick =
  | { kind: 'node'; skill: number }
  | { kind: 'keyword'; id: string }
  | { kind: 'gem'; key: string; level: number | null }
  | { kind: 'augment'; name: string; socketed: boolean; bonded: boolean; slot: string | null };

/** The pick's id in its own list: the skill id, the keyword's id, the gem's key or the augment's name. */
export function pickId(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return String(pick.skill);
    case 'keyword':
      return pick.id;
    case 'augment':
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

/**
 * The pick from a query string: `?keyword=Ignite`, `?gem=SkillGemArc&level=5`, `?augment=Desert%20Rune&bonded=1`,
 * else `?node=52847`; or none.
 */
export function readTooltipPick(search: string): TooltipPick | null {
  const params = new URLSearchParams(search);
  const keyword = params.get(KEYWORD_PARAM);

  if (keyword) {
    return { kind: 'keyword', id: keyword };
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

  for (const param of [KEYWORD_PARAM, GEM_PARAM, LEVEL_PARAM, AUGMENT_PARAM, SOCKETED_PARAM, BONDED_PARAM, SLOT_PARAM]) {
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

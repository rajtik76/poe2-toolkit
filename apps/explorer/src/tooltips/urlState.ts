import { readSelectedNode, withSelectedNode } from '../tree/urlState';

/** What the tooltips sheet shows: a passive node's tooltip, a gem's (at a level, or over its levels) or a keyword popup. */
export type TooltipPick =
  | { kind: 'node'; skill: number }
  | { kind: 'keyword'; id: string }
  | { kind: 'gem'; key: string; level: number | null };

/** The pick's id in its own list: the skill id, the keyword's id or the gem's key. */
export function pickId(pick: TooltipPick): string {
  switch (pick.kind) {
    case 'node':
      return String(pick.skill);
    case 'keyword':
      return pick.id;
    default:
      return pick.key;
  }
}

const KEYWORD_PARAM = 'keyword';
const GEM_PARAM = 'gem';
const LEVEL_PARAM = 'level';

/** The pick from a query string: `?keyword=Ignite`, `?gem=SkillGemArc&level=5`, else `?node=52847`; or none. */
export function readTooltipPick(search: string): TooltipPick | null {
  const params = new URLSearchParams(search);
  const keyword = params.get(KEYWORD_PARAM);

  if (keyword) {
    return { kind: 'keyword', id: keyword };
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

  for (const param of [KEYWORD_PARAM, GEM_PARAM, LEVEL_PARAM]) {
    url.searchParams.delete(param);
  }

  if (pick?.kind === 'keyword') {
    url.searchParams.set(KEYWORD_PARAM, pick.id);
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

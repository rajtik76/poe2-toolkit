import { readSelectedNode, withSelectedNode } from '../tree/urlState';

/** What the tooltips sheet shows: a passive node's tooltip or a keyword popup. */
export type TooltipPick = { kind: 'node'; skill: number } | { kind: 'keyword'; id: string };

const KEYWORD_PARAM = 'keyword';

/** The pick from a query string: `?keyword=Ignite`, else `?node=52847`, as the tree sheet keeps it; or none. */
export function readTooltipPick(search: string): TooltipPick | null {
  const keyword = new URLSearchParams(search).get(KEYWORD_PARAM);

  if (keyword) {
    return { kind: 'keyword', id: keyword };
  }

  const skill = readSelectedNode(search);

  return skill === null ? null : { kind: 'node', skill };
}

/** The URL with the pick set (the other kind's parameter dropped), or both dropped for none. */
export function withTooltipPick(href: string, pick: TooltipPick | null): string {
  const url = new URL(withSelectedNode(href, pick?.kind === 'node' ? pick.skill : null));

  if (pick?.kind === 'keyword') {
    url.searchParams.set(KEYWORD_PARAM, pick.id);
  } else {
    url.searchParams.delete(KEYWORD_PARAM);
  }

  return url.toString();
}

/** The tooltips sheet's link to a node's tooltip, from another sheet. */
export function nodeTooltipHref(skill: number): string {
  return `./?sheet=tooltips&node=${skill}`;
}

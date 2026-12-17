/**
 * The search sheet's state in the URL: `?sheet=search&q=life&kinds=node,mod`: the query and the kinds kept (none: all).
 * A hit is a link to its own sheet, so the way back from it finds the search as it was.
 */

import { HIT_KINDS } from './searchQuery';
import type { HitKind } from './searchQuery';

export interface SearchPick {
  query: string;
  /** The kinds the list keeps; empty keeps every kind. */
  kinds: readonly HitKind[];
}

export const NO_SEARCH: SearchPick = { query: '', kinds: [] };

const QUERY = 'q';
const KINDS = 'kinds';

export function readSearchPick(search: string): SearchPick {
  const params = new URLSearchParams(search);
  const kinds = (params.get(KINDS) ?? '').split(',');

  return {
    query: params.get(QUERY) ?? '',
    // Known kinds only, in the sheet's order.
    kinds: HIT_KINDS.filter((each) => kinds.includes(each)),
  };
}

export function withSearchPick(href: string, pick: SearchPick): string {
  const url = new URL(href);

  for (const [key, value] of [
    [QUERY, pick.query === '' ? null : pick.query],
    [KINDS, pick.kinds.length === 0 ? null : pick.kinds.join(',')],
  ] as const) {
    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}

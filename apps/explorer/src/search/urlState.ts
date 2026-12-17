/**
 * The search sheet's state in the URL: `?sheet=search&q=life&kinds=node,mod&hit=mod:IncreasedLife1`: the query, the
 * kinds kept (none: all), and the hit picked.
 */

import { HIT_KINDS } from './searchQuery';
import type { HitKind } from './searchQuery';

export interface SearchPick {
  query: string;
  /** The kinds the list keeps; empty keeps every kind. */
  kinds: readonly HitKind[];
  /** The hit picked, by its kind and key; null for none. */
  hit: { kind: HitKind; id: string } | null;
}

export const NO_SEARCH: SearchPick = { query: '', kinds: [], hit: null };

const QUERY = 'q';
const KINDS = 'kinds';
const HIT = 'hit';

const isKind = (value: string): value is HitKind => (HIT_KINDS as readonly string[]).includes(value);

export function readSearchPick(search: string): SearchPick {
  const params = new URLSearchParams(search);
  const kinds = (params.get(KINDS) ?? '').split(',');
  const hit = params.get(HIT) ?? '';
  const colon = hit.indexOf(':');
  const kind = hit.slice(0, colon);

  return {
    query: params.get(QUERY) ?? '',
    // Known kinds only, in the sheet's order.
    kinds: HIT_KINDS.filter((each) => kinds.includes(each)),
    hit: colon > 0 && isKind(kind) && colon < hit.length - 1 ? { kind, id: hit.slice(colon + 1) } : null,
  };
}

export function withSearchPick(href: string, pick: SearchPick): string {
  const url = new URL(href);

  for (const [key, value] of [
    [QUERY, pick.query === '' ? null : pick.query],
    [KINDS, pick.kinds.length === 0 ? null : pick.kinds.join(',')],
    [HIT, pick.hit === null ? null : `${pick.hit.kind}:${pick.hit.id}`],
  ] as const) {
    if (value === null) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}

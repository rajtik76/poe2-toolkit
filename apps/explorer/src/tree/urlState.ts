const NODE_PARAM = 'node';

/** The selected skill id from a query string (`?node=52847`), or null. */
export function readSelectedNode(search: string): number | null {
  const value = new URLSearchParams(search).get(NODE_PARAM);

  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

/** The URL with the selection set, or dropped for null. Other parameters stay. */
export function withSelectedNode(href: string, skill: number | null): string {
  const url = new URL(href);

  if (skill === null) {
    url.searchParams.delete(NODE_PARAM);
  } else {
    url.searchParams.set(NODE_PARAM, String(skill));
  }

  return url.toString();
}

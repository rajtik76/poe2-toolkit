/** What the Atlas sheet shows, as its address has it: `?sheet=atlas&tree=Abyss&node=35469`. */
export interface AtlasPick {
  /** One of the Atlas' trees, by the game's id; null for the first, the general one. */
  tree: string | null;
  node: number | null;
}

const TREE_PARAM = 'tree';
const NODE_PARAM = 'node';

export function readAtlasPick(search: string): AtlasPick {
  const params = new URLSearchParams(search);
  const node = params.get(NODE_PARAM);

  return { tree: params.get(TREE_PARAM), node: node !== null && /^\d+$/.test(node) ? Number(node) : null };
}

/** The URL with the pick set, what it lacks dropped. Other parameters stay. */
export function withAtlasPick(href: string, { tree, node }: AtlasPick): string {
  const url = new URL(href);

  for (const [param, value] of [[TREE_PARAM, tree], [NODE_PARAM, node]] as const) {
    if (value === null) {
      url.searchParams.delete(param);
    } else {
      url.searchParams.set(param, String(value));
    }
  }

  return url.toString();
}

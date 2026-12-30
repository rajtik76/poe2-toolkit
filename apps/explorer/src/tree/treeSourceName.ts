import type { TreeStatSource } from '@poe2-toolkit/tree-core';

/** What of the tree gives a stat, in words: "Swift Hunter · passive 200", "jewel in 21984". */
export const treeSourceName = (source: TreeStatSource): string => (source.kind === 'jewel' ? `jewel in ${source.socket}` : `${source.name} · ${source.kind} ${source.skill}`);

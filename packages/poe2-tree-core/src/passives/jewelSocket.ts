/** Which jewel a socket of the passive tree takes. */

import type { JewelInfo, TreeData, TreeNode } from '../types.js';

/** Why a jewel does not go in a socket of the tree. */
export type JewelSocketProblem =
  /** The node holds no jewel, or the tree has no such node. */
  | 'no-socket'
  /** The jewel is a unique, and the socket takes none: a Sinister one, the Lich's Crystalline Phylactery. */
  | 'unique'
  /** The socket takes a Basic Jewel alone (Crystalline Phylactery): no Time-Lost one. */
  | 'not-basic';

/** The bases of a Basic Jewel by id, as the game's popup of the word lists them (`KeywordPopups` `BasicJewel`). */
const BASIC_JEWELS: ReadonlySet<string> = new Set([
  'Metadata/Items/Jewels/JewelStr', // Ruby
  'Metadata/Items/Jewels/JewelDex', // Emerald
  'Metadata/Items/Jewels/JewelInt', // Sapphire
  'Metadata/Items/Jewels/JewelDiamond', // Diamond
]);

/** "Can Socket a non-Unique Basic Jewel into the Phylactery". */
const BASIC_ONLY = 'phylactery_can_only_contain_non_unique_jewel';

/** Hidden, off the base tree: the popup `SinisterJewelSockets` says a unique jewel cannot be socketed in one. */
const isSinister = (node: TreeNode): boolean => node.isJewelSocket === true && node.noRadius === true;

/**
 * Why the jewel does not go in the socket `skill`, or `null` when it does, by what the game's texts say of the socket. A
 * plain socket takes any jewel. A foil unique (Path of Building's `RELIC`) is a unique. A tree without `statIds` (GGG's
 * export) does not tell the Phylactery from a plain socket.
 *
 * Whether the socket is allocated is not asked: the game puts a jewel in an allocated one alone. Nor is it checked that
 * `jewel` is one, or how many of a unique count.
 */
export function jewelSocketProblem(data: TreeData, skill: number, { rarity, base }: Pick<JewelInfo, 'rarity' | 'base'>): JewelSocketProblem | null {
  const node = data.nodes[skill];

  if (!node?.isJewelSocket && !node?.containJewelSocket) {
    return 'no-socket';
  }

  const basicOnly = node.statIds?.includes(BASIC_ONLY) === true;

  if ((rarity === 'UNIQUE' || rarity === 'RELIC') && (basicOnly || isSinister(node))) {
    return 'unique';
  }

  return basicOnly && !BASIC_JEWELS.has(base) ? 'not-basic' : null;
}

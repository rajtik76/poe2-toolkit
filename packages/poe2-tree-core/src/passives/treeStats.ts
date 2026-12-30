/** What the allocated tree gives, stat by stat: each value with the passive, the quest reward or the jewel it comes from. */

import type { BuildAllocation, TreeData, WeaponSet } from '../types.js';
import { takenRewards } from './questRewards.js';
import { nodeShower } from './shownNode.js';

/** What of the tree gives a stat. `J` is what of a jewel does, as the jewel's own stats say it (item-core's `ItemStatSource`). */
export type TreeStatSource<J = unknown> =
  /** A node by its skill id, named as the build shows it: a class's override, a pick. */
  | { kind: 'passive'; skill: number; name: string }
  /** A quest reward, a picked choice in place of its reward. */
  | { kind: 'quest'; skill: number; name: string }
  /** The jewel in the socket of that skill id. */
  | { kind: 'jewel'; socket: number; source: J };

/** A stat, its raw value, and what gives it. */
export interface TreeStat<J = unknown> {
  stat: string;
  value: number;
  source: TreeStatSource<J>;
  /** The passives in the jewel's radius that each get the value, in place of the character: in no total. */
  radiusPassives?: 'small' | 'notable';
}

/** What the build's allocation does not say. */
export interface TreeStatsOptions<J = unknown> {
  /** The weapon set held: passives of the other sets give nothing. The first without it. */
  weaponSet?: WeaponSet;
  /** The stats of the jewels by the skill id of their socket (item-core's `itemStats` of each). Only those in an allocated or a `granted` socket count. */
  jewels?: Readonly<Record<number, readonly { stat: string; value: number; source: J; radiusPassives?: 'small' | 'notable' }[]>>;
  /** Passives the character has from its items and not from a point, by skill id: an amulet's instilled notable, or the jewel socket it opens (Zarokh's Gift). */
  granted?: readonly number[];
}

/**
 * What the tree gives with one weapon set held, stat by stat, each value with its source: the allocated nodes as the
 * build shows them (a class's override, an attribute or a variant pick), those `granted` by items, the taken quest
 * rewards, and the jewels in the allocated and the granted sockets. Sum them by stat id for the totals. Values are raw, as the data
 * has them; a stat that acts on another part ("increased bonuses gained from Equipped Rings") is one more value,
 * applied to nothing. What a jewel gives to the passives in its radius keeps its `radiusPassives` and is not added for
 * each of them. An allocated id the data does not have gives nothing.
 *
 * @throws for a tree without `statValues`: GGG's export, or tree-extractor's data from before them. Its sums would be 0.
 */
export function treeStats<J = unknown>(data: TreeData, allocation: BuildAllocation, options: TreeStatsOptions<J> = {}): TreeStat<J>[] {
  if (!Object.values(data.nodes).some((node) => node.statValues !== undefined)) {
    throw new Error("the tree has no statValues: give tree-extractor's data, extracted again");
  }

  const { weaponSet = 1, jewels = {}, granted = [] } = options;
  const show = nodeShower(data, allocation);
  const held = new Set(allocation.allocated.filter((skill) => (allocation.weaponSets?.[skill] ?? weaponSet) === weaponSet));
  const given = [...new Set([...held, ...granted])];
  const ofSource = ({ statIds = [], statValues = [] }: { statIds?: string[]; statValues?: number[] }, source: TreeStatSource<J>): TreeStat<J>[] =>
    // As many values as ids.
    statIds.map((stat, i) => ({ stat, value: statValues[i]!, source }));

  return [
    ...given.flatMap((skill) => {
      const node = data.nodes[skill];

      if (node === undefined) {
        return [];
      }

      const shown = show(node);

      return ofSource(shown, { kind: 'passive', skill, name: shown.name });
    }),
    ...takenRewards(data, allocation).flatMap((reward) => ofSource(reward, { kind: 'quest', skill: reward.skill, name: reward.name })),
    ...given.flatMap((socket) => (jewels[socket] ?? []).map((each): TreeStat<J> => ({ ...each, source: { kind: 'jewel', socket, source: each.source } }))),
  ];
}

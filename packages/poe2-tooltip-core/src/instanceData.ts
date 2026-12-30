/**
 * The part of the extractors' data some items need: what their tooltips (`itemInstanceInput`) and a paper doll of them
 * (paperdoll-scene's `buildScene`) read, and nothing else. For an app that sends a page only the records of the items it
 * shows, not the whole of item-extractor's, rune-extractor's and mod-extractor's data.
 */

import { pickStatDescriptions, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { itemBase } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import { enchantmentKind } from '@poe2-toolkit/mod-extractor/rolls';

import type { ItemInstanceData } from './instanceInput.js';
import type { TooltipModRung } from './types.js';

/** The entries of a record under some keys, own keys only, in the order given, each once. */
function pick<T>(record: Readonly<Record<string, T>>, keys: Iterable<string>): Record<string, T> {
  return Object.fromEntries([...new Set(keys)].filter((key) => Object.hasOwn(record, key)).map((key) => [key, record[key]!]));
}

/**
 * The skill ids of the passives the items' mods name: a notable an amulet is instilled with (in mod data from before
 * `passive` too), From Nothing's keystone.
 */
function namedPassives(mods: ItemInstanceData['mods'], items: readonly ItemInstance[]): readonly number[] {
  return items.flatMap((item) =>
    [...(item.implicits ?? []), ...(item.explicits ?? []), ...(item.enchants ?? [])].flatMap(({ id, values }) => {
      const mod = Object.hasOwn(mods, id) ? mods[id]! : undefined;

      return mod === undefined ? [] : values.filter((_, roll) => mod.rolls[roll]?.passive === true || enchantmentKind(id, mod) === 'instilled');
    }),
  );
}

/**
 * The records `items` read, from `data`, in its shape:
 *
 * - `items`: each item's base and its unique;
 * - `augments`: the augments in their sockets, and the runes on the body (`tattooedRunes`, as `buildScene` takes them);
 * - `mods`: the base's implicits (the row's of its name the item names), and the item's implicits, explicits and enchantments;
 * - `descriptions`: the blocks that write those mods' stats and the augments' effects, one description set, where the
 *   data has descriptions;
 * - `modLadders`: the rungs of the ladders of those mods (each mod of the same group), where the data has ladders or its
 *   mods have groups: the advanced view counts a tier over them;
 * - `bones`: all of them (a dozen), where the data has them;
 * - `uniques`: the definitions of the items' uniques, where the data has them;
 * - `gems`: the gems their `skill` lines name, where the data has gems;
 * - `qualityTypes`: the kinds of quality the items name, where the data has them;
 * - `passives`: those the items' mods name (a notable an amulet is instilled with, From Nothing's keystone), where the
 *   data has passives.
 *
 * A key the data lacks is left out. What a paper doll reads beside these is its panel, paperdoll-extractor's layout.
 */
export function instanceData<D extends ItemInstanceData>(data: D, items: readonly ItemInstance[], tattooedRunes: readonly (string | null)[] = []): ItemInstanceData {
  const names = items.flatMap((item) => (item.unique === undefined ? [item.base] : [item.base, item.unique]));
  const bases = pick(data.items, names);
  const augments = pick(
    data.augments,
    [...items.flatMap((item) => item.sockets), ...tattooedRunes].filter((augment) => augment !== null),
  );
  const mods = pick(
    data.mods,
    items.flatMap((item) => [
      // The base's, or those of the row of its name the item is (its baseVariant).
      ...(itemBase(data, item)?.implicits ?? []),
      ...(item.implicits ?? []).map((mod) => mod.id),
      ...(item.explicits ?? []).map((mod) => mod.id),
      ...(item.enchants ?? []).map((mod) => mod.id),
    ]),
  );
  const groups = new Set(Object.values(mods).flatMap((mod) => (mod.group == null ? [] : [mod.group])));
  // Without ladders, the mods that are rungs, as the tooltip's own fallback takes them: those with what a tier reads.
  const rungs: Readonly<Record<string, Partial<TooltipModRung>>> =
    data.modLadders ??
    Object.fromEntries(Object.entries(data.mods).filter(([, mod]) => mod.spawnWeights !== undefined && mod.domain !== undefined && mod.group !== undefined));
  const ladders = Object.fromEntries(
    Object.entries(rungs).filter(([, rung]) => rung.group != null && groups.has(rung.group)),
  ) as Record<string, TooltipModRung>;
  const stats = [
    ...Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat)),
    ...Object.values(augments).flatMap((augment) =>
      [...(augment.effectStats ?? []), ...(augment.bondedStats ?? [])].flatMap((slot) => slot.stats.map((stat) => stat.stat)),
    ),
  ];

  const uniques = data.uniques?.filter((definition) => names.includes(definition.unique));

  const skills = (uniques ?? []).flatMap((definition) =>
    [...(definition.implicits ?? []), ...definition.explicits].flatMap((line) => (line.skill === undefined ? [] : [line.skill])),
  );

  return {
    items: bases,
    augments,
    mods,
    ...(uniques !== undefined && uniques.length > 0 && { uniques }),
    ...(data.gems !== undefined && { gems: pick(data.gems, skills) }),
    ...(data.descriptions !== undefined && { descriptions: pickStatDescriptions(statIndexOf(data.descriptions), stats) }),
    ...(groups.size > 0 && { modLadders: ladders }),
    ...(data.bones !== undefined && { bones: data.bones }),
    ...(data.passives !== undefined && { passives: pick(data.passives, namedPassives(data.mods, items).map(String)) }),
    ...(data.qualityTypes !== undefined && { qualityTypes: pick(data.qualityTypes, items.flatMap((item) => item.qualityType ?? [])) }),
  };
}

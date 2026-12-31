/** What a jewel shows beside its mods: how many of it count, and the size of its circle on the passive tree. */

import { statTotals } from './itemMods.js';
import type { ItemMod } from './itemMods.js';
import { missingData } from './problems.js';
import type { ResolvedItemInput } from './resolvedItem.js';
import { clientString, hasClientString } from './strings.js';
import type { TooltipData, TooltipMod } from './types.js';

/** The item class of jewels. */
export const JEWEL = 'Jewel';

/** The size of the circle, by the radius the game names it by. */
const BASE_RADIUS = 'local_jewel_effect_base_radius';

/** Controlled Metamorphosis: a ring of the size its line names. */
const RING = 'local_jewel_variable_ring_radius_value';

/** The prefixes of the Time-Lost jewels. */
const UPGRADE = 'local_jewel_display_radius_change';

/** The size an upgrade's line names. It counts, not the stat: a Very Large one's radii add up to Large. */
const UPGRADE_LINE = /^Upgrades Radius to (.+)$/;

/** A timeless jewel, "Historic": one of all of them counts. */
const HISTORIC = 'local_is_alternate_tree_jewel';

const hasStat = (mod: TooltipMod, stat: string): boolean => mod.rolls.some((roll) => roll.stat === stat);

/** What follows "Limited to: ": "1", "1 Historic" (not with tooltip data from before that text); `null` for an item without a limit. */
export function jewelLimit({ item, limit = item.limit }: Pick<ResolvedItemInput, 'item' | 'limit'>, mods: readonly ItemMod[], data: TooltipData): string | null {
  if (hasClientString('historicLimit', data) && mods.some(({ mod }) => hasStat(mod, HISTORIC))) {
    return clientString('historicLimit', data);
  }

  return limit == null ? null : String(limit);
}

/** The popup a jewel's mod links that says a desecration may destroy it (Undying Hate's "Desecration makes this item unstable"). */
const UNSTABLE_LINK = '[UnstableDesecration|';

/**
 * How often such a jewel can be desecrated: its desecrated mods are of four pools, a tag each (`historic_abyss_jewel_1` to
 * `_4`), one of a pool on it. Seen in the game with none and with three of them: 4 and 1 left (1.0.1.2.2).
 */
const DESECRATIONS = 4;

/**
 * "Can be Desecrated 1 Time." and "Item becomes Unstable when Desecrated", under the description of a jewel a desecration
 * makes unstable. None with all four on it, which is not seen, and with tooltip data from before the texts.
 */
export function desecrationTexts(mods: readonly ItemMod[], data: TooltipData): string[] {
  const left = DESECRATIONS - mods.filter(({ desecrated }) => desecrated).length;

  if (left < 1 || !hasClientString('unstableDesecration', data) || !mods.some(({ mod }) => mod.statsMarkup?.some((line) => line.includes(UNSTABLE_LINK)))) {
    return [];
  }

  return [clientString(left === 1 ? 'desecrationsLeft1' : 'desecrationsLeftN', data, String(left)), clientString('unstableDesecration', data)];
}

/** The size of a jewel's circle by its name: "Small", "Very Large", or "Variable" for a ring its own line names. */
export interface JewelSize {
  name: string;
  variable: boolean;
}

/**
 * The size of a jewel's circle, by the mods on it: the one an "Upgrades Radius to" prefix names, else the radius its mods
 * give, else the one its base's own implicit gives (a unique's definition may leave that out: Against the Darkness).
 * `null` for a jewel without a circle, an item that is no jewel, and tooltip data from before the sizes.
 *
 * @throws for a radius the data has no size for.
 */
export function jewelSize({ item, mods: known }: Pick<ResolvedItemInput, 'item' | 'mods'>, mods: readonly ItemMod[], data: TooltipData): JewelSize | null {
  if (item.itemClass !== JEWEL || data.jewelRadii === undefined) {
    return null;
  }

  if (mods.some(({ mod }) => hasStat(mod, RING))) {
    return { name: clientString('radiusVariable', data), variable: true };
  }

  const upgrade = mods.filter(({ mod }) => hasStat(mod, UPGRADE)).flatMap(({ mod }) => mod.stats.flatMap((line) => UPGRADE_LINE.exec(line)?.[1] ?? []))[0];

  if (upgrade !== undefined) {
    return { name: upgrade, variable: false };
  }

  const radius = statTotals(mods).get(BASE_RADIUS) ?? baseRadius(item.implicits ?? [], known);

  if (radius === undefined) {
    return null;
  }

  const name = data.jewelRadii[radius];

  if (name === undefined) {
    throw missingData(`no jewel size of the radius ${radius}`, 'data.jewelRadii', String(radius));
  }

  return { name, variable: false };
}

/** The radius an implicit of the base gives, a fixed one. */
function baseRadius(implicits: readonly string[], known: ResolvedItemInput['mods']): number | undefined {
  return implicits
    .flatMap((id) => (Object.hasOwn(known, id) ? known[id]!.rolls : []))
    .find((roll) => roll.stat === BASE_RADIUS)?.max;
}

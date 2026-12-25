/** The circle a socketed jewel draws on the tree, read off the jewel as the player sees it: its base, its "Radius:" line and its mods. */

import { plainText } from '../markup.js';
import type { BuildAllocation, JewelInfo, JewelRadii, JewelRadius, JewelRadiusArt, JewelRadiusSize, TreeData } from '../types.js';
import { effectiveStatLines } from './variants.js';

/** Controlled Metamorphosis: a ring instead of a full circle. */
const RING = /^only affects passives in (.+) ring$/i;

/** The prefixes of the Time-Lost jewels. The size they name counts: the values behind them add up to less for Very Large. */
const UPGRADE = /^upgrades radius to (.+)$/i;

/** From Nothing: the circle is around a keystone. The game breaks the line after "Allocated". */
const AROUND_KEYSTONE = /^passives in radius of (.+) can be allocated/i;

/** Timeless jewels, each conqueror with art of its own. */
const CONQUERED = /^passives in radius are conquered by (?:the )?(.+)$/i;

/** Baryanic Leylines (Disciple of Varashta), a passive. */
const TIME_LOST_INCREASE = /^non-unique time-lost jewels have (\d+)% increased radius$/i;

const DEFAULT_ART = 'Default';

/**
 * The circle `jewel` draws, or `null` for a jewel without one (a Ruby), for one whose size or keystone the tree does not
 * have, and for a tree without {@link TreeData.jewelRadii} (GGG's export). `allocation` is the build it is in: a passive
 * can enlarge the Time-Lost jewels.
 */
export function jewelRadius(data: TreeData, jewel: JewelInfo, allocation?: BuildAllocation): JewelRadius | null {
  const radii = data.jewelRadii;

  if (!radii) {
    return null;
  }

  const lines = jewel.mods.flatMap((mod) => plainText(mod).split('\n'));
  const extent = ringOf(radii, lines) ?? circleOf(data, radii, jewel, lines, allocation);
  const around = named(lines, AROUND_KEYSTONE);
  const keystone = around === undefined ? undefined : keystoneNamed(data, around);

  if (!extent || (around !== undefined && keystone === undefined)) {
    return null;
  }

  return { ...extent, ...(keystone !== undefined ? { keystone } : {}), art: artOf(radii, named(lines, CONQUERED)) };
}

/** What `pattern` captures in the first line it matches. */
function named(lines: readonly string[], pattern: RegExp): string | undefined {
  return lines.map((line) => pattern.exec(line)?.[1]).find((name) => name !== undefined);
}

function sizeNamed(radii: JewelRadii, name: string | undefined): JewelRadiusSize | undefined {
  return radii.sizes.find((size) => size.name.toLowerCase() === name?.toLowerCase());
}

function ringOf(radii: JewelRadii, lines: readonly string[]): Pick<JewelRadius, 'radius' | 'innerRadius'> | undefined {
  const size = sizeNamed(radii, named(lines, RING));

  return size && { radius: size.ringOuter, innerRadius: size.ringInner };
}

function circleOf(
  data: TreeData,
  radii: JewelRadii,
  jewel: JewelInfo,
  lines: readonly string[],
  allocation: BuildAllocation | undefined,
): Pick<JewelRadius, 'radius'> | undefined {
  const baseSize = Object.hasOwn(radii.bases, jewel.baseType) ? radii.bases[jewel.baseType] : undefined;
  const size =
    sizeNamed(radii, jewel.radius) ?? sizeNamed(radii, named(lines, UPGRADE)) ?? radii.sizes.find(({ id }) => id === baseSize);

  if (!size) {
    return undefined;
  }

  const enlarged = baseSize !== undefined && jewel.rarity !== 'UNIQUE';

  return { radius: enlarged ? (size.radius * (100 + timeLostIncrease(data, allocation))) / 100 : size.radius };
}

/** The percentage the allocated passives enlarge a non-unique Time-Lost jewel's radius by. */
function timeLostIncrease(data: TreeData, allocation: BuildAllocation | undefined): number {
  return effectiveStatLines(data, allocation?.allocated ?? [], allocation?.variantChoices).reduce(
    (sum, line) => sum + Number(TIME_LOST_INCREASE.exec(line)?.[1] ?? 0),
    0,
  );
}

function keystoneNamed(data: TreeData, name: string): number | undefined {
  return Object.values(data.nodes).find((node) => node.isKeystone && node.name.toLowerCase() === name.toLowerCase())?.skill;
}

/** A conqueror's set: the line and the data name a people a little differently ("Kalguur" and `Kalguuran`, "Abyssals" and `Abyss`). */
function artOf(radii: JewelRadii, conqueror: string | undefined): JewelRadiusArt {
  const set = conqueror && Object.keys(radii.art).find((id) => conqueror.startsWith(id) || id.startsWith(conqueror));

  return radii.art[set || DEFAULT_ART]!;
}

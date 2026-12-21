/**
 * The jewel sockets of a unique: the game shows them as a hidden property ("Has 6 Jewel Sockets (Hidden)") that no
 * table holds, so how many each unique has is listed here. What a socket takes comes from the unique's mod, when it has
 * one: "You can only Socket Ruby Jewels in this item" is `local_can_socket_x_ruby_jewels_exclude_disallowed_types`.
 */

/** The jewel sockets an item has of its own, and the jewels they take. */
export interface ItemJewelSockets {
  /** How many: 6 on Tabula Rasa, 1 on Sekhema's Resolve. */
  count: number;
  /**
   * The jewels they take, by base name (`Ruby`), from the unique's "You can only Socket Ruby Jewels in this item";
   * `null` for any jewel that is not unique.
   */
  only: string[] | null;
}

/**
 * The uniques with jewel sockets, by name, and the mod that says which jewels they take. The count is poe2db's
 * "Has N Jewel Sockets (Hidden)", the same as Path of Building's (`Sockets: J J J J J J`).
 */
export const UNIQUE_JEWEL_SOCKETS: Readonly<Record<string, { count: number; mod?: string }>> = {
  'Tabula Rasa': { count: 6 },
  // Safrin's Resolve, Eshtera's Path and Zaida's Longevity in game: `Words.Text2`.
  "Sekhema's Resolve Fire": { count: 1, mod: 'UniqueLoreweaveSekhemasResolveRuby1' },
  "Sekhema's Resolve Cold": { count: 1, mod: 'UniqueLoreweaveSekhemasResolveSapphire1' },
  "Sekhema's Resolve Lightning": { count: 1, mod: 'UniqueLoreweaveSekhemasResolveEmerald1' },
};

/** "You can only Socket {0} Ruby Jewel in this item": the jewel by its name, lower case. */
const ONLY_JEWEL = /^local_can_socket_x_([a-z]+)_jewels_exclude_disallowed_types$/;

/**
 * The jewel sockets of the unique of that name, `null` for one without. `statsOf` gives a mod's stats by `Mods.Id`,
 * `jewels` the names of the jewel bases.
 * @throws When the mod listed for it is not in the data, names no jewel, or one no base has.
 */
export function uniqueJewelSockets(
  name: string,
  statsOf: (mod: string) => string[] | undefined,
  jewels: readonly string[],
): ItemJewelSockets | null {
  const listed = Object.hasOwn(UNIQUE_JEWEL_SOCKETS, name) ? UNIQUE_JEWEL_SOCKETS[name]! : undefined;

  if (listed === undefined) {
    return null;
  }

  if (listed.mod === undefined) {
    return { count: listed.count, only: null };
  }

  const stats = statsOf(listed.mod);

  if (stats === undefined) {
    throw new Error(`${name}: no mod ${listed.mod}`);
  }

  const only = stats.flatMap((stat) => {
    const word = ONLY_JEWEL.exec(stat)?.[1];

    if (word === undefined) {
      return [];
    }

    const jewel = jewels.find((base) => base.toLowerCase() === word);

    if (jewel === undefined) {
      throw new Error(`${name}: ${stat} names no jewel base`);
    }

    return [jewel];
  });

  if (only.length === 0) {
    throw new Error(`${name}: ${listed.mod} names no jewel`);
  }

  return { count: listed.count, only };
}

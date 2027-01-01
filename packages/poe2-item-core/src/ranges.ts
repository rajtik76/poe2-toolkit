/** How far the values of a modifier may lie from its rolls. */

/**
 * What sanctifying multiplies each value of a modifier by, at most and at least: the game's own words
 * (`KeywordPopups` `Sanctified`): "multiply the values of an items modifiers by a random value ranging from 78% to 122%
 * for each modifier".
 */
const SANCTIFIED = { least: 0.78, most: 1.22 } as const;

/**
 * A roll's range as far as sanctifying takes it either way (a negative roll's too), rounded out. A corruption does the same
 * to the explicit mods of some uniques, a fixed value too, which no text of the game says: seen on players' items (#156).
 */
export function sanctifiedRange([min, max]: readonly [number, number]): [number, number] {
  return [Math.floor(Math.min(min * SANCTIFIED.least, min * SANCTIFIED.most)), Math.ceil(Math.max(max * SANCTIFIED.least, max * SANCTIFIED.most))];
}

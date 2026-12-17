/**
 * The mods sheet's state in the URL: `?sheet=mods&mod=IncreasedMana1&base=Withered%20Wand&roll=12`: the mod picked by
 * its key, the base its weight and tier are read on, and the value of each roll (`5/9` for two).
 */

export interface ModsPick {
  /** The mod's key in mods.json; null for none (the list). */
  mod: string | null;
  /** The base the mod's weight and tier are read on, a key of items.json; null for the first it rolls on. */
  base: string | null;
  /** The value of each roll; a roll without one is at the top of its range. */
  roll: number[];
}

export const NO_MOD: ModsPick = { mod: null, base: null, roll: [] };

const MOD_PARAM = 'mod';
const BASE_PARAM = 'base';
const ROLL_PARAM = 'roll';
const PARAMS = [MOD_PARAM, BASE_PARAM, ROLL_PARAM];

/** The pick in a query string; a roll that does not read as whole numbers is left out. */
export function readModsPick(search: string): ModsPick {
  const params = new URLSearchParams(search);
  const roll = (params.get(ROLL_PARAM) ?? '').split('/');

  return {
    mod: params.get(MOD_PARAM) || null,
    base: params.get(BASE_PARAM) || null,
    roll: roll.every((value) => /^-?\d+$/.test(value)) ? roll.map(Number) : [],
  };
}

/** The URL with the pick set: no mod drops every parameter of it. Other parameters stay. */
export function withModsPick(href: string, pick: ModsPick): string {
  const url = new URL(href);

  for (const param of PARAMS) {
    url.searchParams.delete(param);
  }

  if (pick.mod === null) {
    return url.toString();
  }

  url.searchParams.set(MOD_PARAM, pick.mod);

  if (pick.base !== null) {
    url.searchParams.set(BASE_PARAM, pick.base);
  }

  if (pick.roll.length > 0) {
    url.searchParams.set(ROLL_PARAM, pick.roll.join('/'));
  }

  return url.toString();
}

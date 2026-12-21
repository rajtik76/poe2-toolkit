/**
 * The schema's `ModDomains` enum up to 38, by the value `Mods.Domain` and `BaseItemTypes.ModDomain` hold less 1; `null`
 * where the schema names none. PoE1 and PoE2 share the list, and from 11 up most names are PoE1's alone: PoE2's rows of 11
 * (`Atlas`) are jewels, those of 36 (`Necropolis Monster`) tablets. So a domain is told by its number, never by its name,
 * and the names the schema has since given 39 to 44 (`Deepwater Chart` for the Incursion arms) are left out.
 */
export const MOD_DOMAINS = [
  'Item', 'Flask', 'Monster', 'Chest', 'Area', null, 'Sanctum Relic', null, 'Crafted', 'Base Jewel',
  'Atlas', 'Leaguestone', 'Abyss Jewel', 'Map Device', 'Dummy', 'Delve', 'Delve Area', 'Synthesis A',
  'Synthesis Globals', 'Synthesis Bonus', 'Affliction Jewel', 'Heist Area', 'Heist NPC', 'Heist Trinket',
  'Watchstone', 'Veiled', 'Expedition Relic', 'Unveiled', 'Eldritch Altar', 'Sentinel', 'Memory Line',
  'Sanctum Special', 'Crucible Map', 'Tincture', 'Animal Charm', 'Necropolis Monster', 'Idol', 'Graft',
] as const;

export type ModDomainName = NonNullable<(typeof MOD_DOMAINS)[number]>;

/** The name of a domain's number, `null` for one without a name, past the list, or none. */
export function modDomainName(domain: number | null | undefined): ModDomainName | null {
  return domain != null ? MOD_DOMAINS[domain - 1] ?? null : null;
}

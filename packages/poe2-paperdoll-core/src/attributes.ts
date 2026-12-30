/** Strength, Dexterity and Intelligence: which stats give and raise them, and how they add up. */

/** An attribute, by the key gem-core's `SupportCharacter.attributes` has it under. */
export type Attribute = 'str' | 'dex' | 'int';

const ATTRIBUTES: readonly Attribute[] = ['str', 'dex', 'int'];

/** A stat with its value, and anything the caller keeps beside them: its source. */
interface StatValue {
  stat: string;
  value: number;
}

/** One attribute and what it is made of. */
export interface AttributeTotal<S extends StatValue> {
  /** The attribute as the character has it. */
  value: number;
  /** The class's own. */
  base: number;
  /** What adds to it. */
  flat: S[];
  /** What raises it, in percent. */
  increased: S[];
}

/** The attributes, what each is made of, and the stats met that change them and are not counted. */
export interface CharacterAttributes<S extends StatValue> {
  attributes: Record<Attribute, number>;
  breakdown: Record<Attribute, AttributeTotal<S>>;
  /** With any of these the attributes are not certain. */
  notApplied: S[];
}

/** The attributes each set of words in a stat's id names. */
const NAMED: readonly (readonly [words: string, attributes: readonly Attribute[]])[] = [
  ['strength', ['str']],
  ['dexterity', ['dex']],
  ['intelligence', ['int']],
  ['strength_and_dexterity', ['str', 'dex']],
  ['strength_and_intelligence', ['str', 'int']],
  ['dexterity_and_intelligence', ['dex', 'int']],
  ['all_attributes', ATTRIBUTES],
];

/** What adds to an attribute: `base_strength` on the tree, `additional_strength` on items. */
const FLAT = new Map(NAMED.flatMap(([words, attributes]) => [`base_${words}`, `additional_${words}`].map((stat) => [stat, attributes] as const)));

/** What raises an attribute: `strength_+%`. */
const INCREASED = new Map(NAMED.map(([words, attributes]) => [`${words}_+%`, attributes] as const));

/**
 * The stats that change an attribute by something other than their own value, or change what other parts give: how the
 * game counts them was not seen, so they are given back in place of a guess.
 */
const NOT_APPLIED: ReadonlySet<string> = new Set([
  // "20% less Attributes", "-1 to all Attributes per Level", "per Socket filled", "for each Unique Item Equipped", "per allocated Keystone".
  'gemling_all_attributes_+%_final',
  'local_all_attributes_-_per_level',
  'local_all_attributes_+_per_rune_or_soul_core',
  'local_all_attributes_+%_per_rune_or_soul_core',
  'intelligence_+%_per_equipped_unique',
  'all_attributes_+%_per_assigned_keystone',
  // "Body Armour grants 20% increased Strength".
  'body_armour_grants_x_strength_+%',
  // "Conquered Attribute Passive Skills also grant +5 to Strength".
  'local_historic_abyss_jewel_conquered_attribute_passives_grant_strength',
  'local_historic_abyss_jewel_conquered_attribute_passives_grant_dexterity',
  'local_historic_abyss_jewel_conquered_attribute_passives_grant_intelligence',
  'local_historic_abyss_jewel_conquered_attribute_passives_grant_all_attributes',
  // What raises, or takes away, all that an item or a jewel gives.
  'equipped_jewellery_effect_of_bonuses_+%',
  'equipped_rings_effect_of_bonuses_+%',
  'equipped_ring1_effect_of_bonuses_+%',
  'equipped_ring2_effect_of_bonuses_+%',
  'equipped_amulet_effect_of_bonuses_+%',
  'empowered_medallion_amulet_effect_of_bonuses_+%',
  'phylactery_jewel_socket_effect_+%',
  'minions_get_amulet_stats_instead_of_you',
]);

/**
 * The character's Strength, Dexterity and Intelligence out of its class's own (`base`: tree-core's `ClassDef`) and the
 * stats of its tree and its equipment together (tree-core's `treeStats`, {@link equipmentStats}, or an app's own list):
 * what adds to an attribute is summed, then raised by the sum of what increases it, rounded to the nearest whole
 * number, never below 0. The entries come back as given in the breakdown, so a source stays with its value. Every other
 * stat is left alone.
 */
export function characterAttributes<S extends StatValue>(base: Readonly<Record<Attribute, number>>, stats: readonly S[]): CharacterAttributes<S> {
  const total = (attribute: Attribute): AttributeTotal<S> => {
    const of = (names: ReadonlyMap<string, readonly Attribute[]>) => stats.filter(({ stat }) => names.get(stat)?.includes(attribute) === true);
    const sum = (entries: readonly S[]) => entries.reduce((all, { value }) => all + value, 0);
    const [flat, increased] = [of(FLAT), of(INCREASED)];

    return { value: Math.max(0, Math.round(((base[attribute] + sum(flat)) * (100 + sum(increased))) / 100)), base: base[attribute], flat, increased };
  };
  const breakdown = { str: total('str'), dex: total('dex'), int: total('int') };

  return {
    attributes: { str: breakdown.str.value, dex: breakdown.dex.value, int: breakdown.int.value },
    breakdown,
    notApplied: stats.filter(({ stat }) => NOT_APPLIED.has(stat)),
  };
}

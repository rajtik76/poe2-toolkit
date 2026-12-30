/** Fire, Cold, Lightning and Chaos Resistance: which stats give them and their maximum, the area's penalty and the cap. */

import { isCounted, notCounted } from './statValue.js';
import type { StatValue } from './statValue.js';

/** A resistance of the character panel. */
export type Resistance = 'fire' | 'cold' | 'lightning' | 'chaos';

const ELEMENTAL: readonly Resistance[] = ['fire', 'cold', 'lightning'];
const ALL: readonly Resistance[] = [...ELEMENTAL, 'chaos'];

/** "Maximum Resistance is capped at 75% by default and cannot be higher than 90%" (`ClientStrings` `CharacterPanelFireResistDesc`). */
const DEFAULT_MAXIMUM = 75;
const HIGHEST_MAXIMUM = 90;

/** One resistance and what it is made of, all in percent. */
export interface ResistanceTotal<S extends StatValue> {
  /** The resistance as the character has it: `uncapped`, no higher than `maximum`. */
  value: number;
  /** What it would be without a maximum: the panel's number in brackets. */
  uncapped: number;
  /** 75 with what adds to it, 90 at most. */
  maximum: number;
  /** What the area took off, already off `uncapped`: 0 for Chaos and for a resistance "unaffected by Area Penalties". */
  areaPenalty: number;
  /** What adds to the resistance. */
  added: S[];
  /** What adds to its maximum. */
  addedToMaximum: S[];
}

/** The resistances with what each is made of, and the stats met that change them and are not counted. */
export interface CharacterResistances<S extends StatValue> {
  resistances: Record<Resistance, ResistanceTotal<S>>;
  /** With any of these the resistances are not certain. */
  notApplied: S[];
}

/** What the stats do not say. */
export interface CharacterResistancesOptions {
  /** By how many percent the area the character is in lowers its elemental resistances, as the game writes it: 40, not -40. None without it, as in a town or a hideout. */
  areaPenalty?: number;
}

/** What adds to each resistance. */
const ADDED: ReadonlyMap<string, readonly Resistance[]> = new Map<string, readonly Resistance[]>([
  ...ALL.map((each) => [`base_${each}_damage_resistance_%`, [each]] as const),
  ['base_resist_all_elements_%', ELEMENTAL],
  ['fire_and_cold_damage_resistance_%', ['fire', 'cold']],
  ['fire_and_lightning_damage_resistance_%', ['fire', 'lightning']],
  ['cold_and_lightning_damage_resistance_%', ['cold', 'lightning']],
  ['fire_and_chaos_damage_resistance_%', ['fire', 'chaos']],
  ['cold_and_chaos_damage_resistance_%', ['cold', 'chaos']],
  ['lightning_and_chaos_damage_resistance_%', ['lightning', 'chaos']],
]);

/** What adds to each maximum. */
const ADDED_TO_MAXIMUM: ReadonlyMap<string, readonly Resistance[]> = new Map<string, readonly Resistance[]>([
  ...ALL.map((each) => [`base_maximum_${each}_damage_resistance_%`, [each]] as const),
  ['additional_maximum_all_elemental_resistances_%', ELEMENTAL],
  ['additional_maximum_all_resistances_%', ALL],
]);

/** "Fire Resistance is unaffected by Area Penalties". */
const NO_AREA_PENALTY: ReadonlyMap<string, readonly Resistance[]> = new Map(ELEMENTAL.map((each) => [`${each}_resist_unaffected_by_area_penalties`, [each]]));

/**
 * The stats that change a resistance or its maximum by a rule of their own, or only at times: how the game counts them
 * was not seen, or the stats do not say whether they are on, so they are given back in place of a guess.
 */
const NOT_APPLIED: ReadonlySet<string> = new Set([
  // A resistance set, scaled, taken away or made of another.
  'resist_all_%',
  'elemental_damage_resistance_+%',
  'lightning_damage_resistance_+%',
  'chaos_damage_resistance_is_doubled',
  'zero_chaos_resistance',
  'your_elemental_resistances_do_not_exist',
  'your_lightning_resistance_does_not_exist',
  'override_maximum_damage_resistance_%',
  'modifiers_to_fire_resistance_also_apply_to_cold_lightning_resistance_at_%_value',
  'modifiers_to_maximum_fire_resistance_apply_to_maximum_cold_and_lightning_resistance',
  'maximum_block_modifiers_apply_to_maximum_resistances_instead',
  // "Body Armour grants +75% to Fire Resistance".
  'body_armour_grants_x_base_fire_damage_resistance_%',
  // The value names a row of a table, and the row has the stats: "Grants Lesser Glacial Affinity", "Legacy of Ruby".
  'unique_jewel_conquerors_demand_lesser_affinity_selection',
  'unique_jewel_conquerors_demand_medium_affinity_selection',
  'unique_jewel_conquerors_demand_greater_affinity_selection',
  'local_unique_mages_legacy_1',
  'local_unique_mages_legacy_2',
  'local_unique_mages_legacy_3',
  'local_unique_mages_legacy_4',
  // For each of something the character has.
  'all_resistances_%_per_equipped_corrupted_item',
  'base_chaos_damage_resistance_%_per_equipped_corrupted_item',
  'cold_and_lightning_resist_+_per_equipped_item_with_a_fire_resistance_mod',
  'fire_and_cold_resist_+_per_equipped_item_with_a_lightning_resistance_mod',
  'fire_and_lightning_resist_+_per_equipped_item_with_a_cold_resistance_mod',
  'local_base_chaos_damage_resistance_%_per_rune_or_soul_core',
  'local_resist_all_elements_+%_per_rune_or_soul_core',
  'resist_all_elements_%_per_socketed_non_idol_augment',
  'resist_all_elements_%_per_socketed_rune',
  'elemental_resistance_%_per_stackable_unique_jewel',
  'elemental_resistance_%_per_10_devotion',
  'maximum_fire_resistance_+1_per_X_corresponding_support',
  'maximum_cold_resistance_+1_per_X_corresponding_support',
  'maximum_lightning_resistance_+1_per_X_corresponding_support',
  'chaos_damage_resistance_%_per_endurance_charge',
  'chaos_damage_resistance_%_per_poison_stack',
  'resist_all_elements_%_per_power_charge',
  // On a condition.
  'additional_maximum_all_elemental_resistances_%_if_at_least_5_red_green_blue_supports_socketed',
  'maximum_fire_resistance_+%_if_at_least_5_red_supports_socketed',
  'maximum_cold_resistance_+%_if_at_least_5_blue_supports_socketed',
  'maximum_lightning_resistance_+%_if_at_least_5_green_supports_socketed',
  'unique_fire_damage_resistance_%_when_red_gem_socketed',
  'unique_cold_damage_resistance_%_when_green_gem_socketed',
  'unique_lightning_damage_resistance_%_when_blue_gem_socketed',
  'additional_maximum_all_resistances_%_if_you_have_at_least_100_tribute',
  'additional_maximum_all_resistances_%_with_no_endurance_charges',
  'base_maximum_fire_damage_resistance_%_while_ignited',
  'maximum_elemental_resistance_+%_of_each_elemental_damage_type_youve_been_hit_with_recently',
  'maximum_fire_damage_resistance_+%_while_shapeshifted',
  'maximum_cold_damage_resistance_+%_while_shapeshifted',
  'maximum_lightning_damage_resistance_+%_while_shapeshifted',
  'chaos_damage_resistance_%_when_on_low_life',
  'elemental_resistance_%_when_on_low_life',
  'fire_damage_resistance_%_when_on_low_life',
  'fire_damage_resistance_%_while_totem_active',
  'cold_damage_resistance_%_while_totem_active',
  'lightning_damage_resistance_%_while_totem_active',
  'chaos_damage_resistance_%_while_totem_active',
  'additional_maximum_all_elemental_resistances_%_while_totem_active',
  'chaos_resistance_+_while_using_flask',
  'local_unique_flask_additional_maximum_all_elemental_resistances_%_while_healing',
  'local_unique_flask_resist_all_elements_%_during_flask_effect',
  // Of a buff.
  'fire_damage_resistance_%_while_affected_by_herald_of_ash',
  'cold_damage_resistance_%_while_affected_by_herald_of_ice',
  'lightning_damage_resistance_%_while_affected_by_herald_of_thunder',
  'chaos_damage_resistance_%_while_affected_by_herald_of_agony',
  'maximum_fire_damage_resistance_%_while_affected_by_herald_of_ash',
  'maximum_cold_damage_resistance_%_while_affected_by_herald_of_ice',
  'maximum_lightning_damage_resistance_%_while_affected_by_herald_of_thunder',
  'archon_grants_all_elemental_resistance_+%',
  'base_banner_resist_all_elements_%_to_apply',
  'you_and_allies_in_presence_chaos_damage_resistance_%',
]);

/**
 * The character's resistances as its panel shows them, out of the stats of its tree and its equipment together
 * (tree-core's `treeStats`, {@link equipmentStats}, or an app's own list): what adds to each is summed, the penalty of
 * the area taken off the elemental ones, and the result held at the maximum, itself 75 with what adds to it and 90 at
 * most. The entries come back as given, so a source stays with its value. Every other stat is left alone.
 *
 * @throws for a penalty below 0: it is taken off, so -40 would add.
 */
export function characterResistances<S extends StatValue>(stats: readonly S[], { areaPenalty = 0 }: CharacterResistancesOptions = {}): CharacterResistances<S> {
  if (areaPenalty < 0) {
    throw new RangeError(`areaPenalty is what the area takes off, 40 and not -40: given ${areaPenalty}`);
  }

  const counted = stats.filter(isCounted);
  const total = (resistance: Resistance): ResistanceTotal<S> => {
    const of = (names: ReadonlyMap<string, readonly Resistance[]>) => counted.filter(({ stat }) => names.get(stat)?.includes(resistance) === true);
    const sum = (entries: readonly S[]) => entries.reduce((all, { value }) => all + value, 0);
    const [added, addedToMaximum] = [of(ADDED), of(ADDED_TO_MAXIMUM)];
    const penalty = resistance === 'chaos' || of(NO_AREA_PENALTY).length > 0 ? 0 : areaPenalty;
    const uncapped = sum(added) - penalty;
    const maximum = Math.min(DEFAULT_MAXIMUM + sum(addedToMaximum), HIGHEST_MAXIMUM);

    return { value: Math.min(uncapped, maximum), uncapped, maximum, areaPenalty: penalty, added, addedToMaximum };
  };

  return {
    resistances: { fire: total('fire'), cold: total('cold'), lightning: total('lightning'), chaos: total('chaos') },
    notApplied: notCounted(stats, (stat) => ADDED.has(stat) || ADDED_TO_MAXIMUM.has(stat) || NO_AREA_PENALTY.has(stat), NOT_APPLIED),
  };
}

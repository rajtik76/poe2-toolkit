/** The stats a character's values are made of, and which of them its sums cannot count. */

/** A stat with its value, and anything the caller keeps beside them: its source. */
export interface StatValue {
  stat: string;
  value: number;
  /** Each passive in a jewel's radius gets it, the character does not (item-core's `ItemStat`). */
  radiusPassives?: 'small' | 'notable';
}

/** The stats that change what other parts give, and with it any value of the character's. */
const CHANGES_OTHERS: ReadonlySet<string> = new Set([
  // What raises, or takes away, all that an item or a jewel gives.
  'equipped_jewellery_effect_of_bonuses_+%',
  'equipped_rings_effect_of_bonuses_+%',
  'equipped_ring1_effect_of_bonuses_+%',
  'equipped_ring2_effect_of_bonuses_+%',
  'equipped_amulet_effect_of_bonuses_+%',
  'empowered_medallion_amulet_effect_of_bonuses_+%',
  // "Reflects opposite Ring", "Disables opposite Ring".
  'local_ring_duplicate_other_ring',
  'local_ring_disable_other_ring',
  'phylactery_jewel_socket_effect_+%',
  'quiver_mod_effect_+%',
  'focus_mod_effect_+%',
  // "50% less bonuses gained from Equipped Wand".
  'keystone_arcane_archery',
  'local_unique_jewel_passive_jewel_socket_mod_effect_+%_with_corrupted_magic_jewel_socketed',
  'local_unique_jewel_passive_jewel_socket_mod_effect_+%_with_corrupted_rare_jewel_socketed',
  'minions_get_amulet_stats_instead_of_you',
  // What raises, takes away, copies or changes what passives give.
  'small_passives_effect_+%',
  'local_jewel_small_passive_in_radius_effect_+%',
  'local_jewel_notable_passive_in_radius_effect_+%',
  'local_unique_jewel_non_keystone_passive_in_radius_effect_+%',
  'local_unique_jewel_notable_passive_in_radius_does_nothing',
  'local_jewel_allocated_non_notable_passives_in_radius_grant_nothing',
  'local_jewel_copy_stats_from_unallocated_non_notable_passives_in_radius',
  'local_unique_jewel_passives_in_radius_applied_to_minions_instead',
  'local_jewel_nearby_passives_str_to_dex',
  'local_jewel_nearby_passives_str_to_int',
  'local_jewel_nearby_passives_dex_to_str',
  'local_jewel_nearby_passives_dex_to_int',
  'local_jewel_nearby_passives_int_to_str',
  'local_jewel_nearby_passives_int_to_dex',
  // "Passives in radius are Conquered by the Vaal".
  'local_unique_jewel_alternate_tree_version',
]);

/** Whether the character itself gets the value. */
export function isCounted({ radiusPassives }: StatValue): boolean {
  return radiusPassives === undefined;
}

/**
 * The stats met that change a value of the character's and are in no sum of it: those that change what other parts give,
 * the value's own `notApplied`, and one its sum `counts` that a jewel gives to the passives in its radius.
 */
export function notCounted<S extends StatValue>(stats: readonly S[], counts: (stat: string) => boolean, notApplied: ReadonlySet<string>): S[] {
  return stats.filter((each) => CHANGES_OTHERS.has(each.stat) || notApplied.has(each.stat) || (!isCounted(each) && counts(each.stat)));
}

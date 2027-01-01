/** Behavioural coverage for the StatDescriptions engine on a hand-written `.csd` sample, so the parser and renderer are exercised without a GGPK extract. */

import { describe, expect, it } from 'vitest';

import {
  blockStats,
  buildStatIndex,
  csdInclude,
  gameDecimals,
  inUnit,
  isNamedStat,
  isPassiveStat,
  mergeRangeLine,
  mergeRolledLine,
  pickStatDescriptions,
  renderBlock,
  renderRange,
  unknownHandlers,
  renderRolled,
  shownRange,
  shownUnits,
  shownValues,
  statIndexOf,
  statOrder,
  statValueNames,
} from '../src/statDescriptions';

const SAMPLE = [
  'description',
  '\t1 maximum_life',
  '\t2',
  '\t\t1|# "{0:+d} to maximum Life"',
  '\t\t#|-1 "{0} less maximum Life" negate 1',
  '\tlang "French"',
  '\t\t1|# "{0:+d} au maximum de vie"',
  'description',
  '\t2 minimum_added_fire_damage maximum_added_fire_damage',
  '\t1',
  '\t\t# # "Adds {0} to {1} [Fire|Fire] Damage"',
  'description',
  '\t1 base_curse_duration_+%',
  '\t1',
  '\t\t# "{0}% increased Curse Duration"',
  'description',
  '\t1 attack_speed_+%_per_minute',
  '\t1',
  '\t\t# "{0} Attacks per Second" per_minute_to_per_second 1',
  'description',
  '\t1 body_armour_+%',
  '\t1',
  '\t\t# "{}% increased [Armour] from Equipped Body Armour"',
  'description',
  '\t2 minimum_added_cold_damage maximum_added_cold_damage',
  '\t1',
  '\t\t# # "Adds {} to {} [Cold|Cold] Damage"',
  'description',
  '\t1 life_regeneration_rate_per_minute_%',
  '\t1',
  '\t\t# "Regenerate {0}% of maximum Life per second" per_minute_to_per_second 1',
  'description',
  '\t1 charges_gained_per_minute',
  '\t1',
  '\t\t# "Gains {0} Charges per Second" per_minute_to_per_second_2dp_if_required 1',
  'description',
  '\t1 skill_effect_duration_ms',
  '\t2',
  '\t\t1|# "{0:+d} seconds to Duration" milliseconds_to_seconds 1',
  '\t\t#|-1 "{0} seconds less Duration" milliseconds_to_seconds 1 negate 1',
  'description',
  '\t1 crit_chance_+%_if_ready',
  '\t1',
  '\t\t# "{0}% increased Critical Hit Chance" divide_by_ten_1dp_if_required 1',
  'description',
  '\t1 recovery_duration_deciseconds',
  '\t1',
  '\t\t# "{0:+d} seconds of Recovery" deciseconds_to_seconds 1',
  'description',
  '\t1 duration_per_ten_ms',
  '\t1',
  '\t\t# "{0} seconds" divide_by_ten_0dp 1',
  'description',
  '\t2 local_ruby_jewel_limit local_emerald_jewel_limit',
  '\t2',
  '\t\t!0 0 "You can only Socket {0} Ruby Jewels in this item"',
  '\t\t!0 !0 "You can only Socket {0} Ruby and {1} Emerald Jewels in this item"',
  'description',
  '\t2 base_number_of_projectiles skill_can_fire_arrows',
  '\t3',
  '\t\t# 0 gem_quality "Fires {0:+d} Projectiles"',
  '\t\t# # table_only "Projectiles@{0}"',
  '\t\t2|# 0 "Fires {0} Projectiles"',
  'description',
  '\t1 life_cost_+%',
  '\t2',
  '\t\t1|# "{0}% more Life cost"',
  '\t\t#|-1 "{0}% less Life cost" canonical_line negate 1',
].join('\n');

const index = buildStatIndex(SAMPLE);

const HANDLER_CASES: [handler: string, raw: number, printed: string][] = [
  ['negate', 5, '-5'],
  ['negate_and_double', 5, '-10'],
  ['invert_chance', 30, '70'],
  ['double', 5, '10'],
  ['times_one_point_five', 4, '6'],
  ['multiply_by_four', 3, '12'],
  ['multiply_by_four_and_negate', 3, '-12'],
  ['multiply_by_ten', 3, '30'],
  ['times_twenty', 3, '60'],
  ['multiply_by_one_hundred', 3, '300'],
  ['plus_two_hundred', 5, '205'],
  ['add_one', 2, '3'],
  ['subtract_one', 3, '2'],
  ['30%_of_value', 10, '3'],
  ['60%_of_value', 10, '6'],
  ['multiplicative_damage_modifier', 50, '150'],
  ['multiplicative_permyriad_damage_modifier', 2550, '125.5'],
  ['one_hundred_divide_by_value', 3, '33.33'],
  ['divide_by_two_0dp', 5, '3'],
  ['divide_by_three', 10, '3.33333'],
  ['divide_by_four', 10, '2.5'],
  ['divide_by_five', 12, '2.4'],
  ['divide_by_six', 9, '1.5'],
  ['divide_by_ten_0dp', 25, '3'],
  ['divide_by_ten_1dp', 125, '12.5'],
  ['divide_by_ten_1dp_if_required', 120, '12'],
  ['divide_by_twelve', 18, '1.5'],
  ['divide_by_fifteen_0dp', 40, '3'],
  ['divide_by_twenty', 30, '1.5'],
  ['divide_by_twenty_then_double_0dp', 50, '6'],
  ['divide_by_fifty', 75, '1.5'],
  ['divide_by_one_hundred', 125, '1.25'],
  ['divide_by_one_hundred_0dp', 150, '2'],
  ['divide_by_one_hundred_1dp', 125, '1.3'],
  ['divide_by_one_hundred_2dp', 1234, '12.34'],
  ['divide_by_one_hundred_2dp_if_required', 1200, '12'],
  ['divide_by_one_hundred_and_negate', 125, '-1.25'],
  ['divide_by_one_thousand', 1500, '1.5'],
  ['divide_by_ten_thousand_1dp', 12500, '1.3'],
  ['per_minute_to_per_second', 100, '1.6'],
  ['per_minute_to_per_second_0dp', 90, '2'],
  ['per_minute_to_per_second_1dp', 100, '1.7'],
  ['per_minute_to_per_second_2dp', 100, '1.67'],
  ['per_minute_to_per_second_2dp_if_required', 120, '2'],
  ['milliseconds_to_seconds', 1250, '1.25'],
  ['milliseconds_to_seconds_halved', 1500, '0.75'],
  ['milliseconds_to_seconds_0dp', 1500, '2'],
  ['milliseconds_to_seconds_1dp', 1250, '1.3'],
  ['milliseconds_to_seconds_2dp', 1234, '1.23'],
  ['milliseconds_to_seconds_2dp_if_required', 1000, '1'],
  // Two Hateforges side by side in the game, "4.2 seconds" and "4.20 seconds" (1.0.1.2.3): one exact, one rounded.
  ['milliseconds_to_seconds_2dp_if_required', 4200, '4.2'],
  ['milliseconds_to_seconds_2dp_if_required', 4197, '4.20'],
  // Temporalis, "-2.00 seconds", and GGG's own tree export, "-0.2 seconds".
  ['milliseconds_to_seconds_2dp_if_required', -1998, '-2.00'],
  ['milliseconds_to_seconds_2dp_if_required', -200, '-0.2'],
  ['milliseconds_to_seconds_2dp_if_required', 3984, '3.98'],
  ['deciseconds_to_seconds', 15, '1.50'],
  ['degrees_per_second_to_degrees_2dp_if_required', 540, '0.67'],
  ['degrees_per_second_to_degrees_2dp_if_required', 360, '1'],
];

const handlerIndex = buildStatIndex(
  HANDLER_CASES.flatMap(([handler]) => ['description', `\t1 stat_${handler}`, '\t1', `\t\t# "{0}" ${handler} 1`]).join('\n'),
);

describe('value handlers', () => {
  it.each(HANDLER_CASES)('%s turns %d into %s', (handler, raw, printed) => {
    expect(renderBlock(handlerIndex, [`stat_${handler}`], [raw]).lines).toEqual([printed]);
  });

  it('turns no turn rate into 0 rather than dividing by it, where another stat shows the line', () => {
    const index = buildStatIndex(
      ['description', '\t2 blade_count blade_turn_rate', '\t1', '\t\t# # "{0} blades, a turn every {1} seconds" degrees_per_second_to_degrees_2dp_if_required 2'].join('\n'),
    );

    expect(renderBlock(index, ['blade_count', 'blade_turn_rate'], [3, 0]).lines).toEqual(['3 blades, a turn every 0 seconds']);
  });
});

describe('a value rounded to a zero at its end', () => {
  const index = buildStatIndex(['description', '\t1 every_ms', '\t1', '\t\t# "every {0} seconds" milliseconds_to_seconds_2dp_if_required 1'].join('\n'));

  it('keeps the zero beside its range, whose ends are exact', () => {
    expect(renderRolled(index, ['every_ms'], [4197], [3000], [6000]).lines).toEqual(['every 4.20(3-6) seconds']);
    expect(renderRange(index, ['every_ms'], [3000], [6000]).lines).toEqual(['every (3-6) seconds']);
  });

  it('is shown as the same number either way', () => {
    expect([4197, 4200].map((value) => shownValues(index, ['every_ms'], [value]))).toEqual([[4.2], [4.2]]);
  });
});

describe('blockStats', () => {
  const general = buildStatIndex(['description', '\t2 stage_seconds base_max_stages', '\t1', '\t\t# # "Every {0}s, up to {1}"'].join('\n'));
  const specific = buildStatIndex(['description', '\t1 alone_stat', '\t1', '\t\t# "Alone {0}"'].join('\n'));

  it('gives the stats the block describing a stat renders together, as the file names them', () => {
    expect(blockStats(general, 'stage_seconds')).toEqual(['stage_seconds', 'base_max_stages']);
    // Found through its base_ name, as renderBlock finds it.
    expect(blockStats(general, 'max_stages')).toEqual(['stage_seconds', 'base_max_stages']);
  });

  it('looks through a chain, most specific first, and gives none for a stat no index describes', () => {
    expect(blockStats([specific, general], 'alone_stat')).toEqual(['alone_stat']);
    expect(blockStats([specific, general], 'stage_seconds')).toEqual(['stage_seconds', 'base_max_stages']);
    expect(blockStats([specific, general], 'unknown')).toEqual([]);
  });
});

describe('a two-line stat', () => {
  it('comes out with a real line break where the template has a literal \\n', () => {
    const index = buildStatIndex(['description', '\t1 two_line_stat', '\t1', '\t\t# "First line {0}\\nSecond line"'].join('\n'));

    expect(renderBlock(index, ['two_line_stat'], [3]).lines).toEqual(['First line 3\nSecond line']);
  });
});

describe('csdInclude', () => {
  it('reads the file a description file includes', () => {
    expect(csdInclude('\uFEFFinclude "Data/StatDescriptions/skill_stat_descriptions.csd"\ndescription')).toBe(
      'Data/StatDescriptions/skill_stat_descriptions.csd',
    );
    expect(csdInclude('description\n\t1 maximum_life')).toBeNull();
  });
});

describe('buildStatIndex', () => {
  it('indexes a multi-stat block under each of its stats', () => {
    const min = index.byStat.get('minimum_added_fire_damage');
    const max = index.byStat.get('maximum_added_fire_damage');

    expect(min).toBeDefined();
    expect(min).toStrictEqual(max);
  });

  it('keeps only the English lines, skipping later language blocks', () => {
    const life = index.byStat.get('maximum_life')!;

    expect(life.variants).toHaveLength(2);
    expect(life.variants.every((v) => !v.text.includes('vie'))).toBe(true);
  });

  it('hides a stat marked no_description, even one an included file describes', () => {
    const skill = buildStatIndex(['no_description maximum_life', 'description', '\t1 body_armour_+%', '\t1', '\t\t# "{0}% Armour"'].join('\n'));
    const out = renderBlock([skill, index], ['maximum_life', 'body_armour_+%'], [10, 5]);

    expect(out.lines).toEqual(['5% Armour']);
    expect(out.unresolved).toEqual([]);
  });

  it('shows no line of a block with a stat a more specific file hides, whichever of its stats leads to it', () => {
    const included = buildStatIndex(['description', '\t2 radius radius_is_gem', '\t1', '\t\t# # "Radius is {0}"'].join('\n'));
    const hiding = buildStatIndex('no_description radius');
    const out = renderBlock([hiding, included], ['radius', 'radius_is_gem'], [18, 1]);

    expect(out).toEqual({ lines: [], lineStatIds: [], unresolved: [] });
    expect(renderBlock(included, ['radius', 'radius_is_gem'], [18, 1]).lines).toEqual(['Radius is 18']);
    // As data too.
    const picked = pickStatDescriptions([hiding, included], ['radius', 'radius_is_gem']);

    expect(renderBlock(statIndexOf(picked), ['radius', 'radius_is_gem'], [18, 1]).lines).toEqual([]);
  });

  it('keeps the later block for a stat described twice', () => {
    const twice = buildStatIndex(
      ['description', '\t1 bleed_duration', '\t1', '\t\t# "{0}% old"', 'description', '\t1 bleed_duration', '\t1', '\t\t# "{0}% new"'].join('\n'),
    );

    expect(renderBlock(twice, ['bleed_duration'], [5]).lines).toEqual(['5% new']);
  });

  it('drops a leading byte-order mark', () => {
    const bom = buildStatIndex('﻿' + SAMPLE);

    expect(bom.byStat.has('maximum_life')).toBe(true);
  });
});

describe('renderBlock', () => {
  it('renders a positive value through the {0:+d} template', () => {
    expect(renderBlock(index, ['maximum_life'], [30]).lines).toEqual(['+30 to maximum Life']);
  });

  it('selects the negative variant by condition and applies the negate handler', () => {
    expect(renderBlock(index, ['maximum_life'], [-20]).lines).toEqual(['20 less maximum Life']);
  });

  it('renders a two-stat block once and marks both stats consumed', () => {
    const out = renderBlock(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage'], [3, 7]);

    expect(out.lines).toEqual(['Adds 3 to 7 Fire Damage']);
    expect(out.unresolved).toEqual([]);
  });

  it('strips bbcode down to the display side of the pipe', () => {
    const out = renderBlock(index, ['minimum_added_fire_damage'], [1]);

    expect(out.lines[0]).not.toContain('[');
  });

  it('keeps the keyword links with markup', () => {
    expect(renderBlock(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage'], [3, 7], { markup: true }).lines)
      .toEqual(['Adds 3 to 7 [Fire|Fire] Damage']);
    expect(renderBlock(index, ['body_armour_+%'], [40], { markup: true }).lines).toEqual([
      '40% increased [Armour] from Equipped Body Armour',
    ]);
  });

  it('falls back to the base_-prefixed block for an unprefixed stat', () => {
    expect(renderBlock(index, ['curse_duration_+%'], [25]).lines).toEqual(['25% increased Curse Duration']);
  });

  it('applies value-scaling handlers before filling the template', () => {
    expect(renderBlock(index, ['attack_speed_+%_per_minute'], [240]).lines).toEqual(['4 Attacks per Second']);
  });

  it('converts per minute to per second and keeps the fraction', () => {
    expect(renderBlock(index, ['life_regeneration_rate_per_minute_%'], [30]).lines).toEqual([
      'Regenerate 0.5% of maximum Life per second',
    ]);
  });

  it('rounds the undecorated per-second conversion down to one decimal', () => {
    expect(renderBlock(index, ['life_regeneration_rate_per_minute_%'], [100]).lines).toEqual([
      'Regenerate 1.6% of maximum Life per second',
    ]);
  });

  it('rounds a 2dp per-second conversion half up and drops trailing zeros', () => {
    expect(renderBlock(index, ['charges_gained_per_minute'], [100]).lines).toEqual(['Gains 1.67 Charges per Second']);
    expect(renderBlock(index, ['charges_gained_per_minute'], [15]).lines).toEqual(['Gains 0.25 Charges per Second']);
    expect(renderBlock(index, ['charges_gained_per_minute'], [120]).lines).toEqual(['Gains 2 Charges per Second']);
  });

  it('keeps the full fraction for a division without a precision suffix', () => {
    expect(renderBlock(index, ['skill_effect_duration_ms'], [1500]).lines).toEqual(['+1.5 seconds to Duration']);
  });

  it('keeps the fraction through a negate that follows a division', () => {
    expect(renderBlock(index, ['skill_effect_duration_ms'], [-250]).lines).toEqual(['0.25 seconds less Duration']);
  });

  it('rounds a 1dp division to one decimal', () => {
    expect(renderBlock(index, ['crit_chance_+%_if_ready'], [125]).lines).toEqual(['12.5% increased Critical Hit Chance']);
    expect(renderBlock(index, ['crit_chance_+%_if_ready'], [10]).lines).toEqual(['1% increased Critical Hit Chance']);
  });

  it('prints deciseconds with exactly two decimals', () => {
    expect(renderBlock(index, ['recovery_duration_deciseconds'], [15]).lines).toEqual(['+1.50 seconds of Recovery']);
  });

  it('rounds a 0dp division to a whole number', () => {
    expect(renderBlock(index, ['duration_per_ten_ms'], [25]).lines).toEqual(['3 seconds']);
  });

  it('fills a bare {} placeholder as the implicit next value', () => {
    expect(renderBlock(index, ['body_armour_+%'], [80]).lines).toEqual([
      '80% increased Armour from Equipped Body Armour',
    ]);
  });

  it('fills successive bare {} placeholders from successive values, in order', () => {
    const out = renderBlock(index, ['minimum_added_cold_damage', 'maximum_added_cold_damage'], [3, 7]);

    expect(out.lines).toEqual(['Adds 3 to 7 Cold Damage']);
  });

  it('renders nothing for a value no variant accepts', () => {
    const out = renderBlock(index, ['maximum_life', 'curse_duration_+%'], [0, 25]);

    expect(out.lines).toEqual(['25% increased Curse Duration']);
    expect(out.unresolved).toEqual([]);
  });

  it('renders nothing for a block whose values are all zero, even under a catch-all line', () => {
    expect(renderBlock(index, ['body_armour_+%'], [0]).lines).toEqual([]);
  });

  it('still renders a multi-stat block when only some of its values are zero', () => {
    expect(renderBlock(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage'], [0, 7]).lines).toEqual([
      'Adds 0 to 7 Fire Damage',
    ]);
  });

  it('lists lines in input order, or in description-file order on request', () => {
    expect(renderBlock(index, ['curse_duration_+%', 'maximum_life'], [25, 30]).lines).toEqual([
      '25% increased Curse Duration',
      '+30 to maximum Life',
    ]);
    expect(renderBlock(index, ['curse_duration_+%', 'maximum_life'], [25, 30], { descriptionOrder: true }).lines).toEqual([
      '+30 to maximum Life',
      '25% increased Curse Duration',
    ]);
  });

  it('picks the line by selectBy while rendering the given values', () => {
    expect(renderBlock(index, ['maximum_life'], [0], { selectBy: [1] }).lines).toEqual(['+0 to maximum Life']);
    expect(renderBlock(index, ['body_armour_+%'], [80], { selectBy: [0] }).lines).toEqual([]);
  });

  it('honours !n conditions as any value but n', () => {
    expect(renderBlock(index, ['local_ruby_jewel_limit'], [2]).lines).toEqual([
      'You can only Socket 2 Ruby Jewels in this item',
    ]);
    expect(renderBlock(index, ['local_ruby_jewel_limit', 'local_emerald_jewel_limit'], [1, 3]).lines).toEqual([
      'You can only Socket 1 Ruby and 3 Emerald Jewels in this item',
    ]);
  });

  it('keeps gem_quality lines for quality bonuses and table_only lines out of tooltips', () => {
    expect(renderBlock(index, ['base_number_of_projectiles'], [1]).lines).toEqual([]);
    expect(renderBlock(index, ['base_number_of_projectiles'], [3]).lines).toEqual(['Fires 3 Projectiles']);
    expect(renderBlock(index, ['base_number_of_projectiles'], [1], { quality: true }).lines).toEqual([
      'Fires +1 Projectiles',
    ]);
  });

  it('resolves a stat in the most specific scope, listing included-file lines first', () => {
    const skill = buildStatIndex(['description', '\t1 body_armour_+%', '\t1', '\t\t# "Nova radius is {0} metres" divide_by_ten_1dp_if_required 1'].join('\n'));
    const out = renderBlock([skill, index], ['body_armour_+%', 'maximum_life'], [32, 10], { descriptionOrder: true });

    expect(out.lines).toEqual(['+10 to maximum Life', 'Nova radius is 3.2 metres']);
    expect(out.lineStatIds).toEqual([['maximum_life'], ['body_armour_+%']]);
  });

  it('reports the supplied stats each line renders', () => {
    expect(renderBlock(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage'], [3, 7]).lineStatIds).toEqual([
      ['minimum_added_fire_damage', 'maximum_added_fire_damage'],
    ]);
  });

  it('reads canonical_line as a bare marker, so the handler after it still applies', () => {
    expect(renderBlock(index, ['life_cost_+%'], [-20]).lines).toEqual(['20% less Life cost']);
  });

  it('reports stats that match no block as unresolved, in input order', () => {
    const out = renderBlock(index, ['no_such_stat', 'maximum_life'], [1, 10]);

    expect(out.unresolved).toEqual(['no_such_stat']);
    expect(out.lines).toEqual(['+10 to maximum Life']);
  });
});

describe('mergeRangeLine', () => {
  it('shows each differing number as (low-high), ascending, and keeps the equal ones', () => {
    expect(mergeRangeLine('Deals 1 to 13 Damage, 5 times', 'Deals 20 to 386 Damage, 5 times')).toBe('Deals (1-20) to (13-386) Damage, 5 times');
    expect(mergeRangeLine('-3 to x', '-9 to x')).toBe('(-9--3) to x');
    expect(mergeRangeLine('0.5 per second', '1.25 per second')).toBe('(0.5-1.25) per second');
  });

  it("reads the hyphen of a template's own range as text, not as a minus sign", () => {
    expect(mergeRangeLine('Fires 2-4 Projectiles', 'Fires 3-6 Projectiles')).toBe('Fires (2-3)-(4-6) Projectiles');
    expect(mergeRangeLine('(1-2) and -3', '(1-2) and -5')).toBe('(1-2) and (-5--3)');
  });

  it('keeps the high line whole when the wording differs', () => {
    expect(mergeRangeLine('5% reduced Speed', '5% increased Speed')).toBe('5% increased Speed');
    expect(mergeRangeLine('1 and 2', '1 or 2 and 3')).toBe('1 or 2 and 3');
  });
});

describe('renderRange', () => {
  it('keeps a range where the file words one end apart, picking the line that shows both ends', () => {
    const worded = buildStatIndex(
      [
        'description', '\t1 rage_loss_delay_ms_+', '\t2',
        '\t\t1000 "Rage loss starts 1 second later"',
        '\t\t# "Rage loss starts {0} seconds later" milliseconds_to_seconds 1',
        'description', '\t1 empower', '\t2', '\t\t1 "Empower an additional Attack"', '\t\t# "Empower {0} additional Attacks"',
      ].join('\n'),
    );

    expect(renderRange(worded, ['rage_loss_delay_ms_+'], [1000], [2000]).lines).toEqual(['Rage loss starts (1-2) seconds later']);
    expect(renderRange(worded, ['empower'], [1], [2]).lines).toEqual(['Empower (1-2) additional Attacks']);
    // A value alone still reads its own line.
    expect(renderBlock(worded, ['empower'], [1]).lines).toEqual(['Empower an additional Attack']);
    expect(renderRange(worded, ['empower'], [1], [1]).lines).toEqual(['Empower an additional Attack']);
    // An end at 0 with no line of its own leaves the other end its own wording.
    expect(renderRange(worded, ['empower'], [0], [1], { zeroTakesOtherEnd: false }).lines).toEqual(['Empower an additional Attack']);
  });

  it("words a range through the other end's line where the file keeps a line for one value alone", () => {
    const slots = buildStatIndex(['description', '\t1 charm_slots', '\t2', '\t\t1 "Has {0} Charm Slot"', '\t\t2|# "Has {0} Charm Slots"'].join('\n'));
    const reduced = buildStatIndex(['description', '\t1 foo', '\t2', '\t\t1|# "{0}% increased Foo"', '\t\t#|-1 "{0}% reduced Foo" negate 1'].join('\n'));

    expect(renderRange(slots, ['charm_slots'], [1], [3]).lines).toEqual(['Has (1-3) Charm Slots']);
    expect(renderBlock(slots, ['charm_slots'], [1]).lines).toEqual(['Has 1 Charm Slot']);
    // No line for one value alone: the high end's line as before.
    expect(renderRange(reduced, ['foo'], [-5], [10]).lines).toEqual(['10% increased Foo']);
    // A line for every value: no line words the range, the high end's as before.
    const lure = buildStatIndex(['description', '\t1 lure', '\t2', '\t\t1 "Feather Lure"', '\t\t2 "Wood Lure"'].join('\n'));

    expect(renderRange(lure, ['lure'], [1], [2]).lines).toEqual(['Wood Lure']);
  });

  const index = buildStatIndex(SAMPLE);

  it('renders both ends and merges them, one line per block', () => {
    const { lines, lineStatIds } = renderRange(
      index,
      ['minimum_added_fire_damage', 'maximum_added_fire_damage'],
      [1, 13],
      [20, 386],
    );

    expect(lines).toEqual(['Adds (1-20) to (13-386) Fire Damage']);
    expect(lineStatIds).toEqual([['minimum_added_fire_damage', 'maximum_added_fire_damage']]);
  });

  it('gives a zero end the line of its other end, so the range keeps one template', () => {
    expect(renderRange(index, ['maximum_life'], [0], [2]).lines).toEqual(['+(0-2) to maximum Life']);
    expect(renderRange(index, ['maximum_life'], [2], [0]).lines).toEqual(['+(0-2) to maximum Life']);
  });

  it('pairs the ends by the stats each line renders, keeping a line only one end draws', () => {
    // only_positive has no line for a negative value, so the end that holds -2 draws nothing for it.
    const only = buildStatIndex(['description', '\t1 only_positive', '\t1', '\t\t1|# "{0} only positive"'].join('\n'));
    const both = [only, index];
    const { lines, lineStatIds } = renderRange(
      both,
      ['only_positive', 'base_curse_duration_+%'],
      [-2, 10],
      [5, 20],
    );

    expect(lines).toEqual(['5 only positive', '(10-20)% increased Curse Duration']);
    expect(lineStatIds).toEqual([['only_positive'], ['base_curse_duration_+%']]);

    const reversed = renderRange(both, ['only_positive', 'base_curse_duration_+%'], [5, 10], [-2, 20]);

    // The line only the first end draws keeps its place, ahead of the line that follows it there.
    expect(reversed.lines).toEqual(['5 only positive', '(10-20)% increased Curse Duration']);
    expect(reversed.lineStatIds).toEqual([['only_positive'], ['base_curse_duration_+%']]);
  });

  it('reads a level range as the game shows each level: a zero end draws no line, and the order is kept', () => {
    const level = { zeroTakesOtherEnd: false, ascending: false };
    // A curse's level limit: 20 at the first level, 0 (no limit, no line) at the last.
    const limit = buildStatIndex(['description', '\t1 curse_limit', '\t1', '\t\t1|# "Curse does not apply above level {0}"'].join('\n'));

    expect(renderRange(limit, ['curse_limit'], [20], [0], level).lines).toEqual(['Curse does not apply above level 20']);
    expect(renderRange(limit, ['curse_limit'], [20], [0]).lines).toEqual(['Curse does not apply above level (0-20)']);
    expect(renderRange(index, ['base_curse_duration_+%'], [-16], [-90], level).lines).toEqual(['(-16--90)% increased Curse Duration']);
    expect(mergeRangeLine('-16 x', '-90 x', false)).toBe('(-16--90) x');
  });

  it('never repeats a line when the two ends list their lines in a different order', () => {
    // descriptionOrder off: each end lists its lines in input order, and the inputs differ here only by value.
    const { lines } = renderRange(index, ['base_curse_duration_+%', 'maximum_life'], [10, 5], [20, 6]);

    expect(lines).toEqual(['(10-20)% increased Curse Duration', '+(5-6) to maximum Life']);
  });

  it('shows a value that does not change as it is, and passes the other options through', () => {
    expect(renderRange(index, ['base_curse_duration_+%'], [10], [10], { descriptionOrder: true }).lines).toEqual(['10% increased Curse Duration']);
  });
});

describe("a passive's name", () => {
  it('tells the stats whose value is a passive', () => {
    const both = buildStatIndex('description\n\t2 count base_which\n\t1\n\t\t# # "{0} of {1}" negate 1 passive_hash 2');

    expect(['count', 'which', 'base_which', 'unknown'].map((stat) => isPassiveStat(both, stat))).toEqual([false, true, true, false]);
  });

  it('tells the stats whose value stands for any name, which a mark of the line is not', () => {
    const lines = buildStatIndex('description\n\t3 count legacy which\n\t1\n\t\t# # # "{0} of {1} {2}" canonical_stat 1 mages_legacy_index 2 passive_hash 3');

    expect(['count', 'legacy', 'which', 'unknown'].map((stat) => isNamedStat(lines, stat))).toEqual([false, true, true, false]);
  });

  const around = buildStatIndex('description\n\t1 around\n\t1\n\t\t# "In Radius of {} {0}" passive_hash 1 passive_hash 2');

  it("fills the place of its skill id, which stays without a name for it", () => {
    expect(renderBlock(around, ['around'], [33979]).lines).toEqual(['In Radius of 33979 33979']);
    expect(renderBlock(around, ['around'], [33979], { passiveName: (skill) => `Passive ${skill}` }).lines).toEqual(['In Radius of Passive 33979 Passive 33979']);
    expect(renderRolled(around, ['around'], [33979], [0], [0], { passiveName: () => 'Conduit' }).lines).toEqual(['In Radius of Conduit Conduit']);
    // The ends of a definition's range are no passives.
    const passiveName = (skill: number): string => {
      if (skill !== 33979) {
        throw new Error(`no passive ${skill}`);
      }

      return `[passive:${skill}|Conduit]`;
    };

    expect(renderRolled(around, ['around'], [33979], [0], [65535], { markup: true, passiveName }).lines).toEqual(['In Radius of [passive:33979|Conduit] [passive:33979|Conduit]']);
  });
});

describe('unknownHandlers', () => {
  it('names the handlers no line of which is counted, each once, and none the renderer knows', () => {
    const lines = (...handlers: string[]) => handlers.map((handler, at) => `description\n\t1 stat_${at}\n\t1\n\t\t# "{0} shown" ${handler}`).join('\n');

    expect(unknownHandlers(buildStatIndex(lines('negate 1 canonical_line', 'passive_hash 1', '30%_of_value 1', '')))).toEqual([]);
    expect(unknownHandlers(buildStatIndex(lines('zeta_new 1', 'negate 1 mod_100 1', 'zeta_new 1 canonical_line', 'constructor 1')))).toEqual(['constructor', 'mod_100', 'zeta_new']);
  });
});

describe('pickStatDescriptions and statIndexOf', () => {
  it('keeps the blocks the stats need, lines as the file writes them, and renders the same through them', () => {
    const picked = pickStatDescriptions(index, ['maximum_life', 'maximum_added_fire_damage', 'curse_duration_+%', 'unknown_stat']);

    expect(picked.blocks).toEqual([
      { stats: ['maximum_life'], lines: ['1|# "{0:+d} to maximum Life"', '#|-1 "{0} less maximum Life" negate 1'], order: 0 },
      { stats: ['minimum_added_fire_damage', 'maximum_added_fire_damage'], lines: ['# # "Adds {0} to {1} [Fire|Fire] Damage"'], order: 1 },
      { stats: ['base_curse_duration_+%'], lines: ['# "{0}% increased Curse Duration"'], order: 2 },
    ]);
    expect(picked.stats).toEqual({
      maximum_life: 0,
      minimum_added_fire_damage: 1,
      maximum_added_fire_damage: 1,
      'curse_duration_+%': 2,
      'base_curse_duration_+%': 2,
    });

    const again = statIndexOf(JSON.parse(JSON.stringify(picked)));
    const ids = ['maximum_life', 'minimum_added_fire_damage', 'maximum_added_fire_damage', 'curse_duration_+%'];

    expect(renderBlock(again, ids, [-5, 3, 7, 20], { markup: true })).toEqual(renderBlock(index, ids, [-5, 3, 7, 20], { markup: true }));
  });

  it('picks one block once for every stat it renders', () => {
    const picked = pickStatDescriptions(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage']);

    expect(picked.blocks).toHaveLength(1);
    expect(picked.stats).toEqual({ minimum_added_fire_damage: 0, maximum_added_fire_damage: 0 });
  });

  it('keeps the block a stat resolves to when the file describes it again in another block', () => {
    const twice = buildStatIndex(
      [
        'description',
        '\t2 local_minimum_added_fire_damage local_maximum_added_fire_damage',
        '\t1',
        '\t\t# # "Adds {0} to {1} old"',
        'description',
        '\t1 local_maximum_added_fire_damage',
        '\t1',
        '\t\t# "{0} new"',
      ].join('\n'),
    );
    const ids = ['local_minimum_added_fire_damage', 'local_maximum_added_fire_damage'];
    const again = statIndexOf(pickStatDescriptions(twice, ids));

    expect(renderBlock(again, ids, [2, 4]).lines).toEqual(renderBlock(twice, ids, [2, 4]).lines);
  });

  it("keeps a chain's resolution: a stat a more specific file describes alone stays out of an included block", () => {
    const specific = buildStatIndex(['description', '\t1 b', '\t1', '\t\t# "B from specific {0}"'].join('\n'));
    const included = buildStatIndex(['description', '\t2 a b', '\t1', '\t\t# # "A {0} and B {1} from include"'].join('\n'));
    const chain = [specific, included];
    const again = statIndexOf(pickStatDescriptions(chain, ['a', 'b']));

    expect(renderBlock(again, ['b'], [5]).lines).toEqual(renderBlock(chain, ['b'], [5]).lines);
    expect(renderBlock(again, ['a', 'b'], [2, 5]).lines).toEqual(renderBlock(chain, ['a', 'b'], [2, 5]).lines);
    expect(renderBlock(again, ['b'], [5]).lines).toEqual(['B from specific 5']);
  });

  it('keeps a stat on its own resolution when the file names it with a base_ prefix in another scope', () => {
    const specific = buildStatIndex(['description', '\t1 base_b', '\t1', '\t\t# "base B {0}"'].join('\n'));
    const included = buildStatIndex(['description', '\t2 a b', '\t1', '\t\t# # "A {0} B {1}"'].join('\n'));
    const chain = [specific, included];
    const again = statIndexOf(pickStatDescriptions(chain, ['a']));

    // b alone goes to the specific file's base_b, which was not asked for: it renders through no block here.
    expect(renderBlock(again, ['a', 'b'], [2, 5]).lines).toEqual(renderBlock(chain, ['a', 'b'], [2, 5]).lines);
  });

  it('keeps a hidden stat hidden', () => {
    const skill = buildStatIndex('no_description maximum_life');
    const picked = pickStatDescriptions([skill, index], ['maximum_life', 'body_armour_+%']);

    expect(picked.blocks).toEqual([
      { stats: ['maximum_life'], lines: [], order: 0 },
      // A block of the included file comes before every block of the file that includes it, as descriptionOrder lists them.
      { stats: ['body_armour_+%'], lines: ['# "{}% increased [Armour] from Equipped Body Armour"'], order: -999_996 },
    ]);
    expect(renderBlock(statIndexOf(picked), ['maximum_life', 'body_armour_+%'], [10, 5]).lines).toEqual([
      '5% increased Armour from Equipped Body Armour',
    ]);
    const chainIds = ['maximum_life', 'body_armour_+%'];
    const specific = buildStatIndex(['description', '\t1 maximum_life', '\t1', '\t\t# "{0} life"'].join('\n'));

    expect(renderBlock(statIndexOf(pickStatDescriptions([specific, index], chainIds)), chainIds, [10, 5], { descriptionOrder: true }).lines)
      .toEqual(renderBlock([specific, index], chainIds, [10, 5], { descriptionOrder: true }).lines);
  });

  it('rejects a stat pointing at a block that is not there', () => {
    expect(() => statIndexOf({ blocks: [], stats: { maximum_life: 0 } })).toThrow('"maximum_life" points at block 0');
  });

  it('makes one index of sets picked apart from one file: the first set that has a stat renders it, lines in file order', () => {
    const lifeAndFire = pickStatDescriptions(index, ['maximum_life', 'maximum_added_fire_damage']);
    const curseAndLife = pickStatDescriptions(index, ['curse_duration_+%', 'maximum_life']);
    const both = statIndexOf([curseAndLife, lifeAndFire]);
    const ids = ['curse_duration_+%', 'minimum_added_fire_damage', 'maximum_added_fire_damage', 'maximum_life'];

    expect(renderBlock(both, ids, [20, 3, 7, 30], { descriptionOrder: true }).lines).toEqual(
      renderBlock(index, ids, [20, 3, 7, 30], { descriptionOrder: true }).lines,
    );
    expect(renderBlock(both, ids, [20, 3, 7, 30], { descriptionOrder: true }).lines).toEqual([
      '+30 to maximum Life', 'Adds 3 to 7 Fire Damage', '20% increased Curse Duration',
    ]);
    // The index of a set is kept: the same set gives the same index.
    expect(statIndexOf(lifeAndFire)).toBe(statIndexOf(lifeAndFire));
  });
});

describe('mergeRolledLine', () => {
  it('writes each ranged number as value(low-high) and a fixed one as itself', () => {
    expect(mergeRolledLine('50% increased Spell Damage', '(45-54)% increased Spell Damage')).toBe('50(45-54)% increased Spell Damage');
    expect(mergeRolledLine('Adds 3 to 11 Fire Damage', 'Adds (2-4) to 11 Fire Damage')).toBe('Adds 3(2-4) to 11 Fire Damage');
    expect(mergeRolledLine('-7 to x', '(-9--3) to x')).toBe('-7(-9--3) to x');
    expect(mergeRolledLine('+3 to Level of all Chaos Spell Skills', '+3 to Level of all Chaos Spell Skills')).toBe('+3 to Level of all Chaos Spell Skills');
  });

  it("keeps the rolled line's words where the file words a value apart, and the line whole where the numbers do not pair", () => {
    expect(mergeRolledLine('Has 1 Charm Slot', 'Has (1-3) Charm Slots')).toBe('Has 1(1-3) Charm Slot');
    expect(mergeRolledLine('Empower an additional Attack', 'Empower (1-2) additional Attacks')).toBe('Empower an additional Attack');
  });
});

describe('renderRolled', () => {
  it('renders a mod at its values with each range beside them, line by line', () => {
    const index = buildStatIndex(SAMPLE);

    expect(renderRolled(index, ['maximum_life', 'base_curse_duration_+%'], [11, 20], [10, 20], [14, 20], { descriptionOrder: true }).lines).toEqual([
      '+11(10-14) to maximum Life',
      '20% increased Curse Duration',
    ]);
    expect(
      renderRolled(index, ['minimum_added_fire_damage', 'maximum_added_fire_damage'], [3, 11], [2, 9], [4, 12], { markup: true }).lines,
    ).toEqual(['Adds 3(2-4) to 11(9-12) [Fire|Fire] Damage']);
  });

  it("writes a range in the order of the roll's ends, as the game does, a negated one high to low", () => {
    const index = buildStatIndex(SAMPLE);

    expect(renderRolled(index, ['maximum_life'], [-12], [-15], [-10]).lines).toEqual(['12(15-10) less maximum Life']);
    expect(renderRolled(index, ['maximum_life'], [12], [10], [15]).lines).toEqual(['+12(10-15) to maximum Life']);
  });

  it('keeps a line the range has not as the values render it', () => {
    const index = buildStatIndex(SAMPLE);

    // The range's ends are both 0: it has no line, the rolled value has.
    expect(renderRolled(index, ['maximum_life'], [5], [0], [0]).lines).toEqual(['+5 to maximum Life']);
  });
});

describe('the names of the values a line looks up', () => {
  const FILE = [
    'description', '\t1 legacy', '\t1', '\t\t# "Legacy of {0}" mages_legacy_index 1',
    'description', '\t2 level skill', '\t1', '\t\t# # "{0:+d} to Level of all {1} Skills" specific_skill 2',
    'description', '\t1 amount', '\t1', '\t\t# "{0} Amount"',
    'description', '\t1 lesser', '\t1', '\t\t# "Grants {0}" lesser_affinity 1',
    '',
  ].join('\n');
  const names = { mages_legacy_index: { 7: '[LegacyOfJade|Jade]' }, specific_skill: { 57: 'Ice Nova 2' }, tempest_mod_text: { 1: 'Unused' } };
  const set = pickStatDescriptions({ ...buildStatIndex(FILE), names }, ['legacy', 'level', 'skill', 'amount', 'lesser']);
  const index = statIndexOf(set);

  it('come with the blocks that look them up, and no other', () => {
    expect(set.names).toEqual({ mages_legacy_index: names.mages_legacy_index, specific_skill: names.specific_skill });
    expect(pickStatDescriptions(index, ['amount'])).not.toHaveProperty('names');
    expect(pickStatDescriptions(index, ['legacy']).names).toEqual({ mages_legacy_index: names.mages_legacy_index });
  });

  it('show in place of the numbers, a value without a name as it is', () => {
    expect(renderBlock(index, ['legacy'], [7], { markup: true }).lines).toEqual(['Legacy of [LegacyOfJade|Jade]']);
    expect(renderBlock(index, ['legacy', 'level', 'skill'], [7, 2, 57]).lines).toEqual(['Legacy of Jade', '+2 to Level of all Ice Nova 2 Skills']);
    expect(renderBlock(index, ['legacy', 'lesser'], [8, 3]).lines).toEqual(['Legacy of 8', 'Grants 3']);
  });

  it('show in a range where both its ends are the same: two names are no range', () => {
    expect(renderRange(index, ['legacy'], [1], [14]).lines).toEqual(['Legacy of (1-14)']);
    expect(renderRange(index, ['legacy'], [7], [7]).lines).toEqual(['Legacy of Jade']);
    expect(renderRange(index, ['level', 'skill'], [3, 57], [3, 57]).lines).toEqual(['+3 to Level of all Ice Nova 2 Skills']);
    expect(renderRange(index, ['level', 'skill'], [1, 57], [3, 57]).lines).toEqual(['+(1-3) to Level of all Ice Nova 2 Skills']);
  });

  it('are found by a stat the file names with a base_ prefix', () => {
    const base = { ...buildStatIndex(['description', '\t1 base_legacy', '\t1', '\t\t# "Legacy of {0}" mages_legacy_index 1', ''].join('\n')), names };

    expect(renderRange(base, ['legacy'], [7], [7]).lines).toEqual(['Legacy of Jade']);
    expect(renderRange(base, ['legacy'], [1], [7]).lines).toEqual(['Legacy of (1-7)']);
  });

  it('have "(...)" for their range beside the rolled value, the numbers of the line their own', () => {
    expect(renderRolled(index, ['legacy'], [7], [1], [14], { markup: true }).lines).toEqual(['Legacy of [LegacyOfJade|Jade](...)']);
    expect(renderRolled(index, ['level', 'skill'], [2, 57], [1, 0], [3, 0]).lines).toEqual(['+2(1-3) to Level of all Ice Nova 2 Skills']);
    expect(renderRolled(index, ['level', 'skill'], [2, 57], [1, 1], [3, 301]).lines).toEqual(['+2(1-3) to Level of all Ice Nova 2(...) Skills']);
    expect(renderRolled(index, ['legacy'], [8], [1], [14]).lines).toEqual(['Legacy of 8']);
  });

  it('are read by the stat, null for one that has none', () => {
    expect(statValueNames(index, 'legacy')).toEqual({ 7: '[LegacyOfJade|Jade]' });
    expect(['level', 'amount', 'lesser', 'unknown'].map((stat) => statValueNames(index, stat))).toEqual([null, null, null, null]);
  });

  it('are those of every set an index is made of, the first with a lookup before the others', () => {
    const other = { ...pickStatDescriptions(buildStatIndex(FILE), ['lesser']), names: { lesser_affinity: { 3: 'Lesser Vitae Affinity' }, mages_legacy_index: { 7: 'Another' } } };

    expect(renderBlock(statIndexOf([set, other]), ['legacy', 'lesser'], [7, 3]).lines).toEqual(['Legacy of Jade', 'Grants Lesser Vitae Affinity']);
    expect(renderBlock([buildStatIndex(FILE), index], ['legacy'], [7]).lines).toEqual(['Legacy of Jade']);
  });
});

describe('statOrder', () => {
  it("gives the place of a stat's block in the file, by its own or its base_ id, and none for a stat it does not describe", () => {
    const index = buildStatIndex(SAMPLE);
    const life = statOrder(index, 'maximum_life')!;

    expect(statOrder(index, 'curse_duration_+%')!).toBeGreaterThan(life);
    expect(statOrder(index, 'minimum_added_fire_damage')!).toBeGreaterThan(life);
    expect(statOrder(index, 'nope')).toBeNull();
  });
});

describe('shownValues', () => {
  const index = buildStatIndex(SAMPLE);

  it("gives each stat's value as its line shows it, its handlers applied, parallel to the stats", () => {
    expect(shownValues(index, ['attack_speed_+%_per_minute'], [240])).toEqual([4]);
    expect(shownValues(index, ['charges_gained_per_minute'], [100])).toEqual([1.67]);
    // A negative value on the line that negates it; both stats of a block, given in any order.
    expect(shownValues(index, ['maximum_life'], [-5])).toEqual([5]);
    expect(shownValues(index, ['maximum_added_fire_damage', 'minimum_added_fire_damage'], [9, 3])).toEqual([9, 3]);
    // A stat the file keys with a "base_" prefix.
    expect(shownValues(index, ['curse_duration_+%'], [20])).toEqual([20]);
  });

  it('gives a value as the line prints it: a fraction under the integer format rounded', () => {
    const scaled = buildStatIndex(['description', '\t1 thing_count', '\t1', '\t\t# "{0} Things" times_one_point_five 1'].join('\n'));

    expect(shownValues(scaled, ['thing_count'], [5])).toEqual([8]);
    expect(renderBlock(scaled, ['thing_count'], [5]).lines).toEqual(['8 Things']);
  });

  it('gives null for a stat no line shows: none describes it, or its value picks none', () => {
    expect(shownValues(index, ['nowhere', 'maximum_life'], [1, 0])).toEqual([null, null]);
  });
});

describe('malformed description files', () => {
  it('rejects a "description" line that ends the file', () => {
    expect(() => buildStatIndex('description')).toThrow('"description" at line 0 has no header line');
  });

  it.each([
    ['a stat count that is not a number', 'many life'],
    ['a negative stat count', '-1'],
    ['fewer stat ids than the count says', '2 only_one'],
  ])('rejects a header with %s', (_, header) => {
    expect(() => buildStatIndex(['description', `\t${header}`].join('\n'))).toThrow(`bad stat-count header "\t${header}" at line 1`);
  });

  it('rejects a header that ends the file', () => {
    expect(() => buildStatIndex(['description', '\t1 maximum_life'].join('\n'))).toThrow('header at line 1 has no line-count line');
  });

  it.each(['lots', '-2', '1.5'])('rejects the line count "%s"', (count) => {
    expect(() => buildStatIndex(['description', '\t1 maximum_life', `\t${count}`].join('\n'))).toThrow(`bad line count "\t${count}" at line 2`);
  });
});

describe('handlers the engine does not know', () => {
  const odd = buildStatIndex(
    [
      'description',
      '\t1 unknown_handler_stat',
      '\t1',
      '\t\t# "{0} unchanged" no_such_handler 1',
      'description',
      '\t1 handler_past_the_values',
      '\t1',
      '\t\t# "{0} unchanged" negate 2',
      'description',
      '\t1 handler_without_index',
      '\t1',
      '\t\t# "{0} unchanged" negate',
      'description',
      '\t1 handler_at_index_zero',
      '\t1',
      '\t\t# "{0} unchanged" negate 0',
    ].join('\n'),
  );

  it.each(['unknown_handler_stat', 'handler_past_the_values', 'handler_without_index', 'handler_at_index_zero'])(
    'leaves the value of %s as it is',
    (stat) => {
      expect(renderBlock(odd, [stat], [7]).lines).toEqual(['7 unchanged']);
    },
  );
});

describe('templates and conditions beyond the values given', () => {
  it('prints nothing for a placeholder that has no value', () => {
    const wide = buildStatIndex(['description', '\t1 lonely_stat', '\t1', '\t\t# "({0})({1})({})({})"'].join('\n'));

    // {0} and the first bare {} both read value 0; the second bare {} and {1} have none.
    expect(renderBlock(wide, ['lonely_stat'], [4]).lines).toEqual(['(4)()(4)()']);
  });

  it('reads a condition beyond the block\'s stats as a 0 value', () => {
    // The line asks about a second stat the block does not have: that one is 0, which "# 0" accepts.
    const short = buildStatIndex(['description', '\t1 first_stat', '\t1', '\t\t# 0 "first only: {0}"'].join('\n'));

    expect(renderBlock(short, ['first_stat'], [5]).lines).toEqual(['first only: 5']);
  });
});

describe('shownUnits and inUnit', () => {
  const unitsOf = (handlers: string, min = 1, max = 10) => shownUnits(buildStatIndex(['description', '\t1 foo', '\t1', `\t\t# "{0} Foo" ${handlers}`, ''].join('\n')), ['foo'], [min], [max])[0];

  it('gives the division a line writes its value by, with its rounding', () => {
    expect(unitsOf('divide_by_one_hundred 1')).toEqual({ divisor: 100 });
    expect(unitsOf('per_minute_to_per_second 1')).toEqual({ divisor: 60, decimals: 1, rounding: 'down' });
    expect(unitsOf('milliseconds_to_seconds_2dp 1')).toEqual({ divisor: 1000, decimals: 2, rounding: 'nearest' });
    expect(unitsOf('divide_by_ten_0dp 1')).toEqual({ divisor: 10, decimals: 0, rounding: 'nearest' });
    expect(unitsOf('canonical_line negate 1')).toEqual({ divisor: -1 });
    expect(unitsOf('negate 1 divide_by_ten_1dp 1')).toEqual({ divisor: -10, decimals: 1, rounding: 'nearest' });
  });

  it('gives none for a raw value, null for a rule that is no division', () => {
    expect(unitsOf('')).toBeUndefined();
    // Of another value of the line.
    expect(unitsOf('negate 2')).toBeUndefined();
    expect(unitsOf('add_one 1')).toBeNull();
    expect(unitsOf('add_one 1 negate 1')).toBeNull();
    expect(unitsOf('negate 1 add_one 1')).toBeNull();
    // Rounded before it is divided again.
    expect(unitsOf('divide_by_ten_1dp 1 negate 1')).toBeNull();
  });

  it('gives none where no line writes the number: no block, no line, a line without it', () => {
    const index = buildStatIndex(['description', '\t1 base_foo', '\t2', '\t\t1|5 "Instant" negate 1', '\t\t6|# "{0} Foo" negate 1', ''].join('\n'));

    expect(shownUnits(index, ['other', 'foo'], [1, 1], [2, 2])).toEqual([undefined, undefined]);
    expect(shownUnits(index, ['base_foo'], [-9], [-7])).toEqual([undefined]);
    expect([shownUnits(index, ['base_foo'], [6], [8]), shownUnits(index, ['foo'], [6], [8])]).toEqual([[{ divisor: -1 }], [{ divisor: -1 }]]);
  });

  it('writes a raw value in a unit, as the lines do', () => {
    expect([inUnit({ divisor: 100 }, 711), inUnit({ divisor: 100 }, 853), inUnit({ divisor: -1 }, -10)]).toEqual([7.11, 8.53, 10]);
    expect([inUnit({ divisor: 60, decimals: 1, rounding: 'down' }, 179), inUnit({ divisor: 60, decimals: 1, rounding: 'nearest' }, 179)]).toEqual([2.9, 3]);
    expect(inUnit({ divisor: 3 }, 10)).toBe(3.33333);
    expect(Object.is(inUnit({ divisor: -1 }, 0), 0)).toBe(true);
  });
});

describe('shownRange', () => {
  const index = buildStatIndex(SAMPLE);

  it("gives each stat's range as its line shows it, handlers applied at both ends, parallel to the stats", () => {
    expect(shownRange(index, ['attack_speed_+%_per_minute'], [120], [240])).toEqual([{ min: 2, max: 4 }]);
    expect(shownRange(index, ['maximum_added_fire_damage', 'minimum_added_fire_damage'], [13, 1], [386, 20])).toEqual([
      { min: 13, max: 386 },
      { min: 1, max: 20 },
    ]);
    // A fixed roll shows one number at both ends.
    expect(shownRange(index, ['base_curse_duration_+%'], [10], [10])).toEqual([{ min: 10, max: 10 }]);
  });

  it('orders a negated range low to high, as the line writes it, or first end to second when asked', () => {
    // -10 to -20 on the "less" line shows 10 to 20: "(10-20) less maximum Life".
    expect(renderRange(index, ['maximum_life'], [-10], [-20]).lines).toEqual(['(10-20) less maximum Life']);
    expect(shownRange(index, ['maximum_life'], [-10], [-20])).toEqual([{ min: 10, max: 20 }]);
    expect(shownRange(index, ['maximum_life'], [-20], [-10])).toEqual([{ min: 10, max: 20 }]);
    expect(shownRange(index, ['maximum_life'], [-20], [-10], { ascending: false })).toEqual([{ min: 20, max: 10 }]);
  });

  it("reads both ends through the high end's line where the ends are worded apart, as renderRange keeps it", () => {
    const reduced = buildStatIndex(['description', '\t1 foo', '\t2', '\t\t1|# "{0}% increased Foo"', '\t\t#|-1 "{0}% reduced Foo" negate 1'].join('\n'));

    expect(renderRange(reduced, ['foo'], [-10], [10]).lines).toEqual(['10% increased Foo']);
    expect(shownRange(reduced, ['foo'], [-10], [10])).toEqual([{ min: -10, max: 10 }]);
    // One wording at both ends: each end as its line shows it.
    expect(shownRange(reduced, ['foo'], [-20], [-10])).toEqual([{ min: 10, max: 20 }]);
  });

  it("shows a zero end at 0 on the other end's line, unless a zero end draws none", () => {
    expect(shownRange(index, ['maximum_life'], [0], [2])).toEqual([{ min: 0, max: 2 }]);
    expect(shownRange(index, ['maximum_life'], [0], [2], { zeroTakesOtherEnd: false })).toEqual([{ min: null, max: 2 }]);
  });

  it('gives null for an end no line shows, the other end kept in its place', () => {
    const capped = buildStatIndex(['description', '\t1 cap', '\t2', '\t\t#|99 "{0}% Capped"', '\t\t# ""'].join('\n'));

    expect(shownRange(capped, ['cap'], [5], [100])).toEqual([{ min: 5, max: null }]);
    expect(shownRange(index, ['nowhere'], [1], [2])).toEqual([{ min: null, max: null }]);
  });

  it('gives null for a stat its line prints no number for, a number of the text not taken for it', () => {
    const fixed = buildStatIndex(
      [
        'description', '\t1 bleed_25', '\t1', '\t\t# "25% chance to inflict Bleeding"',
        'description', '\t2 one two', '\t1', '\t\t# # "{1} and {} things"',
      ].join('\n'),
    );

    expect(shownRange(fixed, ['bleed_25'], [1], [1])).toEqual([{ min: null, max: null }]);
    // shownValues still gives the value its line picks.
    expect(shownValues(fixed, ['bleed_25'], [1])).toEqual([1]);
    // "{1}" and the bare "{}" (index 0) both print.
    expect(shownRange(fixed, ['one', 'two'], [1, 2], [3, 4])).toEqual([{ min: 1, max: 3 }, { min: 2, max: 4 }]);
  });
});

describe('gameDecimals', () => {
  it('writes a number as the game does: a 32-bit float, an exact half to the even digit', () => {
    // Bonestorm 13 and Perfect Strike 14, exact halves; Flameblast 12 and Gathering Storm 13, floats beside a half.
    expect([29.25, 25.75, 24.85, 30.05].map((value) => gameDecimals(value, 1))).toEqual(['29.2', '25.8', '24.9', '30.0']);
    // Bonestorm's cast time, and one that is no half.
    expect([0.125, 1.1].map((value) => gameDecimals(value, 2))).toEqual(['0.12', '1.10']);
  });
});

describe('renderBlock, selectFirst', () => {
  const index = buildStatIndex([
    'description', '\t1 targets', '\t3', '\t\t0 "up to {0:+d} Targets"', '\t\t1 "up to {0:+d} Target"', '\t\t2|# "up to {0:+d} Targets"', '',
    'description', '\t1 strikes', '\t2', '\t\t1 gem_quality "Strikes {0:+d} time"', '\t\t# "Strikes {0} times"', '',
  ].join('\n'));
  const line = (stat: string, value: number) => renderBlock(index, [stat], [value], { quality: true, selectBy: [1], selectFirst: [value] }).lines;

  it('words a value the file has a line for, 0 too, and another by selectBy, among the lines for quality', () => {
    expect([line('targets', 0), line('targets', 1)]).toEqual([['up to +0 Targets'], ['up to +1 Target']]);
    expect([line('strikes', 0), line('strikes', 1)]).toEqual([['Strikes +0 time'], ['Strikes +1 time']]);
  });
});

import { buildStatIndex } from '@poe2-toolkit/stat-descriptions';
import { describe, expect, it } from 'vitest';

import { rawModValues } from '../src/values';

const index = buildStatIndex(
  [
    'description',
    '\t1 life_regeneration_rate_per_minute',
    '\t1',
    '\t\t# "Regenerate {0} Life per second" per_minute_to_per_second 1',
    'description',
    '\t1 movement_speed_+%',
    '\t2',
    '\t\t1|# "{0}% increased Movement Speed"',
    '\t\t#|-1 "{0}% reduced Movement Speed" negate 1',
    'description',
    '\t2 minimum_added_fire_damage maximum_added_fire_damage',
    '\t1',
    '\t\t# # "Adds {0} to {1} Fire Damage"',
    'description',
    '\t1 critical_strike_chance_+%',
    '\t1',
    '\t\t# "{0}% increased Critical Hit Chance" divide_by_one_hundred_0dp 1',
    'description',
    '\t1 thing_count',
    '\t1',
    '\t\t# "{0} Things" times_one_point_five 1',
  ].join('\n'),
);

const mod = (...rolls: [string, number, number][]) => ({ rolls: rolls.map(([stat, min, max]) => ({ stat, min, max })) });

describe('rawModValues', () => {
  it("finds each roll's raw value from the number its line shows, the line's handlers undone", () => {
    // Stored per minute, shown per second.
    expect(rawModValues(index, mod(['life_regeneration_rate_per_minute', 60, 600]), [1.5])).toEqual([90]);
    // A "reduced" line shows a negative value as a positive number; its words tell which.
    expect(rawModValues(index, mod(['movement_speed_+%', -20, 20]), [10], ['10% increased Movement Speed'])).toEqual([10]);
    expect(rawModValues(index, mod(['movement_speed_+%', -20, 20]), [10], ['10% reduced Movement Speed'])).toEqual([-10]);
    expect(rawModValues([index], mod(['movement_speed_+%', -20, -5]), [10])).toEqual([-10]);
    // Without its words, or words of no such line, the lowest.
    expect(rawModValues(index, mod(['movement_speed_+%', -20, 20]), [10], ['Something else'])).toEqual([-10]);
    // Two rolls of one line.
    expect(rawModValues(index, mod(['minimum_added_fire_damage', 1, 5], ['maximum_added_fire_damage', 6, 12]), [3, 9])).toEqual([3, 9]);
  });

  it('takes the lowest of the values a rounding handler shows alike', () => {
    // 5 x 1.5 is 7.5, printed "8" under the integer format; 6 x 1.5 shows 9.
    expect(rawModValues(index, mod(['thing_count', 1, 10]), [8])).toEqual([5]);
    expect(rawModValues(index, mod(['critical_strike_chance_+%', 100, 3000]), [10])).toEqual([950]);
  });

  it('gives null for a roll with no number, or none its range shows so', () => {
    expect(rawModValues(index, mod(['movement_speed_+%', 1, 20], ['nowhere', 1, 2]), [null, 1])).toEqual([null, null]);
    expect(rawModValues(index, mod(['movement_speed_+%', 1, 20]), [25])).toEqual([null]);
    // A range written high to low is searched all the same.
    expect(rawModValues(index, mod(['movement_speed_+%', 20, 1]), [7])).toEqual([7]);
  });

  it('searches a range too wide to try value by value near the value its ends point to', () => {
    // 1000 shown is 99950 and up (rounded to whole), the lowest taken, as in a narrow range.
    expect(rawModValues(index, mod(['critical_strike_chance_+%', 100, 300000]), [1000])).toEqual([99950]);
    // Across zero, each side its own line: the words tell -10 from 10, as in a narrow range.
    expect(rawModValues(index, mod(['movement_speed_+%', -5000, 5000]), [10], ['10% reduced Movement Speed'])).toEqual([-10]);
    expect(rawModValues(index, mod(['movement_speed_+%', -5000, 5000]), [10], ['10% increased Movement Speed'])).toEqual([10]);
    // A side whose ends show one number (-1 alone, shown 0) is tried at its first value; 0 itself shows no number.
    expect(rawModValues(index, mod(['critical_strike_chance_+%', -1, 300000]), [0])).toEqual([-1]);
    // A stat no line shows has nothing to point to.
    expect(rawModValues(index, mod(['nowhere', 1, 5000]), [1])).toEqual([null]);
  });

  it('tells a value rounded to the number from the exact one by the line: a Hateforge at "4.20 seconds" from one at "4.2"', () => {
    const rage = buildStatIndex(['description', '\t1 every_ms', '\t1', '\t\t# "every {0} seconds" milliseconds_to_seconds_2dp_if_required 1'].join('\n'));
    const mod = { rolls: [{ stat: 'every_ms', min: 3000, max: 6000 }] };

    expect(rawModValues(rage, mod, [4.2], ['every 4.2 seconds'])).toEqual([4200]);
    expect(rawModValues(rage, mod, [4.2], ['every 4.20 seconds'])).toEqual([4195]);
  });
});

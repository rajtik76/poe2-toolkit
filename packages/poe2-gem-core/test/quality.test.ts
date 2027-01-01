import { describe, expect, it } from 'vitest';

import { qualityLines } from '../src/quality.js';
import type { QualityBonus } from '../src/quality.js';

/** Arc's chains, worded by the game apart for the bonus and for the skill. */
const CHAINS: QualityBonus = {
  set: 0,
  stats: [{ id: 'number_of_chains', permille: 100 }],
  own: [{ level: 1, values: [5] }, { level: 10, values: [7] }],
  descriptions: {
    blocks: [{
      stats: ['number_of_chains'],
      lines: ['1 gem_quality "Chains {0:+d} time"', '# gem_quality "Chains {0:+d} times"', '1 "[Chain|Chains] {0} time"', '# "[Chain|Chains] {0} times"'],
      order: 0,
    }],
    stats: { number_of_chains: 0 },
  },
};

describe('qualityLines', () => {
  it("words the bonus with its range, the skill's own line it adds to, and the two together", () => {
    expect(qualityLines([CHAINS], 12, 20)).toEqual([{ set: 0, bonus: ['Chains +2(0-2) times'], own: ['[Chain|Chains] 7 times'], total: ['[Chain|Chains] 9 times'] }]);
  });

  it("takes the skill's values from the last level that changes them, and the whole part of the bonus", () => {
    expect(qualityLines([CHAINS], 9, 19)[0]).toMatchObject({ own: ['[Chain|Chains] 5 times'], total: ['[Chain|Chains] 6 times'] });
  });

  it('is a line of its own where the skill has no value of it, also where the file words it for quality alone', () => {
    const { set, stats, descriptions } = CHAINS;
    const bonus = { set, stats, descriptions };
    const qualityOnly = { ...bonus, set: 1, descriptions: { ...bonus.descriptions, blocks: [{ ...bonus.descriptions.blocks[0]!, lines: bonus.descriptions.blocks[0]!.lines.slice(0, 2) }] } };
    const [lines] = qualityLines([qualityOnly], 1, 20);

    expect(lines).toEqual({ set: 1, bonus: ['Chains +2(0-2) times'], own: [], total: ['Chains +2 times'] });
    // At no quality the skill shows nothing of it.
    expect(qualityLines([qualityOnly], 1, 0)[0]).toMatchObject({ own: [], total: [] });
  });

  it("words a bonus by its own value beside a stat quality does not change: Pinnacle of Power in the game, 1.0.1.2.3", () => {
    const pinnacle: QualityBonus = {
      set: 0,
      stats: [{ id: 'damage_per_charge', permille: 100 }, { id: 'is_gem', permille: 0 }],
      own: [{ level: 20, values: [15, 1] }],
      descriptions: {
        blocks: [{ stats: ['damage_per_charge', 'is_gem'], lines: ['1|# 0 "{0:+d}% more per Charge"', '1|# # "{0}% more per Charge, for all Ailments"'], order: 0 }],
        stats: { damage_per_charge: 0, is_gem: 0 },
      },
    };

    expect(qualityLines([pinnacle], 20, 0)).toEqual([
      { set: 0, bonus: ['+0(0-2)% more per Charge'], own: ['15% more per Charge, for all Ailments'], total: ['15% more per Charge, for all Ailments'] },
    ]);
  });
});

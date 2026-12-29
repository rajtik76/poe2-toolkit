/** One mod's lines outside a tooltip, as an item shows them. */

import { describe, expect, it } from 'vitest';

import { modLines } from '../src/index';
import type { Line, ModLinesInput } from '../src/index';
import { DATA, DESCRIPTIONS, mod } from './fixture';

const MODS: ModLinesInput['mods'] = {
  Life: mod([['base_maximum_life', 1, 9]], { stats: ['+(1-9) to maximum Life'] }),
  SmallLife: mod([['base_maximum_life', 1, 9]], { stats: ['+(1-9) to maximum Life'], radiusPassives: 'small' }),
  NotableLife: mod([['base_maximum_life', 1, 9]], { radiusPassives: 'notable' }),
  Ring: mod([['ring_radius', 1, 3]], { stats: ['Only affects Passives in Large Ring'] }),
  Around: { ...mod([]), stats: [], rolls: [{ stat: 'around_keystone_hash', min: 0, max: 0, passive: true }] },
  Dark: mod([['base_maximum_life', 1, 9]], { domain: 'Unveiled' }),
  // A mod that raises every other of its item, itself among them.
  Raising: { ...mod([]), rolls: [{ stat: 'base_maximum_life', min: 50, max: 100, raises: { tags: [], implicits: true, explicits: true } }] },
  // Its stats the other way round than the descriptions list them.
  Turned: mod([['local_attack_speed_+%', 1, 5], ['base_maximum_life', 1, 9]], { stats: ['(1-5)% increased Attack Speed', '+(1-9) to maximum Life'] }),
  Unknown: mod([['of_another_patch', 1, 9]], { stats: ['(1-9) of another patch'] }),
};
const WITH_RING = {
  blocks: [...DESCRIPTIONS.blocks, { stats: ['ring_radius'], lines: [1, 2, 3].map((size) => `${size} "Only affects Passives in ${['Small', 'Medium', 'Large'][size - 1]} Ring"`), order: 90 }],
  stats: { ...DESCRIPTIONS.stats, ring_radius: DESCRIPTIONS.blocks.length },
};
const text = (line: Line): string => line.map((span) => span.text).join('');
const lines = (id: string, values?: readonly number[], more: Partial<ModLinesInput> = {}): string[] =>
  modLines({ id, mods: MODS, descriptions: WITH_RING, passives: { 33979: { name: 'Conduit' } }, ...(values && { values }), ...more }, DATA).map(text);

describe('modLines', () => {
  it('writes a mod at its values, and over its whole range without them', () => {
    expect(lines('Life', [5])).toEqual(['+5 to maximum Life']);
    expect(lines('Life')).toEqual(['+(1-9) to maximum Life']);
    // The range needs no descriptions.
    expect(modLines({ id: 'Life', mods: MODS }, DATA).map(text)).toEqual(['+(1-9) to maximum Life']);
  });

  it("lists a mod's lines in the game's order, a range without descriptions in the order of its stats", () => {
    expect(modLines({ id: 'Turned', mods: MODS }, DATA).map(text)).toEqual(['(1-5)% increased Attack Speed', '+(1-9) to maximum Life']);
    expect(lines('Turned')).toEqual(['+(1-9) to maximum Life', '(1-5)% increased Attack Speed']);
    expect(lines('Turned', [5, 9])).toEqual(['+9 to maximum Life', '5% increased Attack Speed']);
  });

  it("says whom in a jewel's radius it gives its stats", () => {
    expect(lines('SmallLife', [5])).toEqual(['Small Passive Skills in Radius also grant +5 to maximum Life']);
    expect(lines('SmallLife')).toEqual(['Small Passive Skills in Radius also grant +(1-9) to maximum Life']);
    expect(lines('NotableLife', [5])).toEqual(['Notable Passive Skills in Radius also grant +5 to maximum Life']);
  });

  it('writes the words each value picks, those of the top of the range without one', () => {
    expect([1, 2, 3].flatMap((size) => lines('Ring', [size]))).toEqual([
      'Only affects Passives in Small Ring', 'Only affects Passives in Medium Ring', 'Only affects Passives in Large Ring',
    ]);
    expect(lines('Ring')).toEqual(['Only affects Passives in Large Ring']);
  });

  it('names the passive of its value, a link to it, and has no line without one', () => {
    expect(lines('Around', [33979])).toEqual(['Passives in Radius of Conduit can be Allocated', 'without being connected to your tree']);
    expect(modLines({ id: 'Around', values: [33979], mods: MODS, descriptions: DESCRIPTIONS, passives: { 33979: { name: 'Conduit' } } }, DATA)[0]![1])
      .toEqual({ text: 'Conduit', colour: 'magic', underline: true, passive: 33979 });
    expect(lines('Around')).toEqual([]);
    expect(() => lines('Around', [7])).toThrow('no passive 7');
  });

  it('adds nothing of an item: no band of a desecrated mod, no raise by itself', () => {
    expect(modLines({ id: 'Dark', values: [5], mods: MODS, descriptions: DESCRIPTIONS }, DATA)).toEqual([[{ text: '+5 to maximum Life', colour: 'magic' }]]);
    expect(lines('Raising', [50])).toEqual(['+50 to maximum Life']);
  });

  it('shows its own line for a stat the descriptions do not know', () => {
    expect(lines('Unknown', [5])).toEqual(['(1-9) of another patch']);
  });

  it('refuses an unknown mod, another number of values, and values without descriptions', () => {
    expect(() => lines('constructor')).toThrow('no mod "constructor"');
    expect(() => lines('Life', [1, 2])).toThrow('mod "Life" has 1 rolls, given 2 values');
    expect(() => modLines({ id: 'Life', values: [5], mods: MODS }, DATA)).toThrow('has values, and the input has no descriptions');
  });
});

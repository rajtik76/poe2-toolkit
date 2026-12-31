/** A jewel's limit, its size and its lines, in its tooltip and as the passive tree's `JewelInfo`. */

import { newUnique } from '@poe2-toolkit/item-core';
import type { CoreBase, ItemInstance } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, instanceData, itemInstanceInput, jewelInfo } from '../src/index';
import type { ItemInstanceData, Line, TooltipData, TooltipItem, TooltipMod } from '../src/index';
import { DATA, DESCRIPTIONS, item, mod } from './fixture';

const jewelBase = (extra: Partial<TooltipItem> = {}): TooltipItem & CoreBase => ({
  ...item({ classLabel: 'Jewel', ...extra }), itemClass: 'Jewel', classFlags: [], maxSockets: 0, maxQuality: 0,
});
const unique = (limit: number | null, name = 'A unique'): TooltipItem & CoreBase => ({ ...item({ rarity: 'unique', name, limit }), itemClass: null, classFlags: null, maxSockets: null, maxQuality: null });

/** A radius no line writes. */
const radius = (value: number): TooltipMod['rolls'][number] => ({ stat: 'local_jewel_effect_base_radius', min: value, max: value, described: false });
const withRadius = (rolls: [string, number, number][], value: number, extra: Partial<TooltipMod> = {}): TooltipMod => {
  const plain = mod(rolls, { generationType: 'Unique', ...extra });

  return { ...plain, rolls: [...plain.rolls, radius(value)] };
};

const DATA_IN: ItemInstanceData = {
  items: {
    Diamond: jewelBase({ name: 'Diamond' }),
    'Time-Lost Ruby': jewelBase({ implicits: ['Small'] }),
    'Iron Hat': { ...jewelBase(), itemClass: 'Helmet' },
    'From Nothing': unique(1, 'From Nothing'),
    'Grand Spectrum': unique(3),
    'Heroic Tragedy': unique(null),
  },
  augments: {},
  mods: {
    Small: withRadius([], 1000),
    Odd: withRadius([], 1234),
    Around: { ...withRadius([], 1000, { stats: [] }), rolls: [{ stat: 'around_keystone_hash', min: 0, max: 0, passive: true }, radius(1000)] },
    Upgrade: withRadius([['local_jewel_display_radius_change', 2, 2]], 300, { generationType: 'Prefix', stats: ['25% reduced Effect', 'Upgrades Radius to Large'] }),
    Ring: mod([['local_jewel_variable_ring_radius_value', 1, 8]]),
    Historic: mod([['local_is_alternate_tree_jewel', 1, 1]]),
    Life: mod([['base_maximum_life', 1, 9]]),
    Unstable: mod([['base_maximum_life', 1, 9]], { statsMarkup: ['[UnstableDesecration|Desecration makes this item unstable]'] }),
    Dark: mod([['base_maximum_life', 1, 9]], { domain: 'Unveiled' }),
    SmallLife: mod([['base_maximum_life', 1, 9]], { radiusPassives: 'small' }),
    NotableLife: mod([['base_maximum_life', 1, 9]], { radiusPassives: 'notable' }),
  },
  descriptions: DESCRIPTIONS,
  passives: { 33979: { name: 'Conduit' }, 4959: { name: 'Heavy Frost' } },
};
const TOOLTIPS: TooltipData = { ...DATA, jewelRadii: { 1000: 'Small', 1300: 'Large' } };

const jewel = (extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: 'Diamond', rarity: 'rare', sockets: [], ...extra });
const text = (line: Line): string => line.map((span) => span.text).join('');
const sections = (instance: ItemInstance, more: object = {}, data = TOOLTIPS): string[][] =>
  buildTooltip({ ...itemInstanceInput(DATA_IN, instance)!, ...more }, data).sections.map((section) => section.map(text));
const AROUND = { id: 'Around', values: [33979, 1000] };
const FROM_NOTHING = jewel({ rarity: 'unique', unique: 'From Nothing', explicits: [AROUND] });

describe("a jewel's tooltip", () => {
  it('has its limit and its size under its class', () => {
    expect(sections(FROM_NOTHING)[0]).toEqual(['Jewel', 'Limited to: 1', 'Radius: Small']);
    expect(sections(jewel({ rarity: 'unique', unique: 'Grand Spectrum' }))[0]).toEqual(['Jewel', 'Limited to: 3']);
    expect(sections(jewel())[0]).toEqual(['Jewel']);
  });

  it('names who made a unique before its class', () => {
    const origin = { id: 'Kalguuran', format: 'Kalguuran {0}' };
    const items = { ...DATA_IN.items, 'Heroic Tragedy': { ...unique(null), origin } };
    const first = (more: object) => text(buildTooltip({ ...itemInstanceInput({ ...DATA_IN, items }, jewel({ rarity: 'unique', unique: 'Heroic Tragedy' }))!, ...more }, TOOLTIPS).sections[0]![0]!);

    expect(first({})).toBe('Kalguuran Jewel');
    expect(first({ advanced: true, itemLevel: 82 })).toBe('Kalguuran Jewel: Item Level 82');
    // An entry of its own class, and one without a class.
    const own = (entry: object) => sections(jewel(), { items: { Diamond: { ...DATA_IN.items.Diamond!, origin, ...entry } } });

    expect(own({})[0]).toEqual(['Kalguuran Jewel']);
    expect(own({ classLabel: null }).flat()).not.toContain('Kalguuran ');
  });

  it('shows the one limit of the Historic jewels, which their mod tells', () => {
    const tragedy = jewel({ rarity: 'unique', unique: 'Heroic Tragedy', explicits: [{ id: 'Historic', values: [1] }] });
    const strings = Object.fromEntries(Object.entries(TOOLTIPS.strings).filter(([id]) => id !== 'HistoricJewelLimit'));

    expect(sections(tragedy)[0]).toEqual(['Jewel', 'Limited to: 1 Historic']);
    // Tooltip data from before the text.
    expect(sections(tragedy, {}, { ...TOOLTIPS, strings })[0]).toEqual(['Jewel']);
  });

  it("shows its base's size, the one it is upgraded to, and a variable one in the colour of what a mod sets", () => {
    const size = (instance: ItemInstance) => sections(instance)[0]!.find((line) => line.startsWith('Radius'));

    expect(size(jewel({ base: 'Time-Lost Ruby' }))).toBe('Radius: Small');
    expect(size(jewel({ base: 'Time-Lost Ruby', explicits: [{ id: 'Upgrade', values: [2, 300] }] }))).toBe('Radius: Large');
    expect(size(jewel({ explicits: [{ id: 'Ring', values: [4] }] }))).toBe('Radius: Variable');

    const row = buildTooltip(itemInstanceInput(DATA_IN, jewel({ explicits: [{ id: 'Ring', values: [4] }] }))!, TOOLTIPS).sections[0]![1]!;

    expect(row.map((span) => span.colour)).toEqual(['default', 'augmented']);
  });

  it("shows its base's size for a unique whose definition leaves the base's implicit out", () => {
    const data: ItemInstanceData = {
      ...DATA_IN,
      items: { ...DATA_IN.items, 'Time-Lost Diamond': jewelBase({ implicits: ['Gone', 'Small'] }), 'Against the Darkness': unique(1, 'Against the Darkness') },
      uniques: [{ unique: 'Against the Darkness', base: 'Time-Lost Diamond', implicits: [], explicits: [{ id: 'SmallLife' }] }],
    };

    expect(jewelInfo(data, TOOLTIPS, { base: 'Time-Lost Diamond', unique: 'Against the Darkness', rarity: 'unique', sockets: [], explicits: [{ id: 'SmallLife', values: [4] }] })).toEqual({
      name: 'Against the Darkness', rarity: 'UNIQUE', base: 'Time-Lost Diamond', baseName: 'Base', radius: 'Small', mods: ['Small Passive Skills in Radius also grant +4 to maximum Life'],
    });
  });

  it('shows no size on another item and with tooltip data from before the sizes, and refuses a radius without one', () => {
    expect(sections(jewel({ base: 'Iron Hat', explicits: [{ id: 'Small', values: [1000] }] }))[0]).toEqual(['Jewel']);
    expect(sections(jewel({ base: 'Time-Lost Ruby' }), {}, DATA)[0]).toEqual(['Jewel']);
    expect(() => sections(jewel({ explicits: [{ id: 'Odd', values: [1234] }] }))).toThrow('no jewel size of the radius 1234');
  });

  it('says how often a jewel a desecration makes unstable can be desecrated, by the desecrated mods on it', () => {
    const texts = (data = TOOLTIPS, ...ids: string[]) => sections(jewel({ explicits: ids.map((id) => ({ id, values: [5] })) }), {}, data).at(-1)!.slice(1);
    const strings = Object.fromEntries(Object.entries(TOOLTIPS.strings).filter(([id]) => !id.includes('Desecration')));

    expect(texts(TOOLTIPS, 'Unstable', 'Dark')).toEqual(['Can be Desecrated 3 Times.', 'Item becomes Unstable when Desecrated']);
    expect(texts(TOOLTIPS, 'Unstable', 'Dark', 'Dark', 'Dark')).toEqual(['Can be Desecrated 1 Time.', 'Item becomes Unstable when Desecrated']);
    expect(texts(TOOLTIPS, 'Unstable', 'Dark', 'Dark', 'Dark', 'Dark')).toEqual([]);
    expect(texts(TOOLTIPS, 'Life', 'Dark')).toEqual([]);
    // Tooltip data from before the texts.
    expect(texts({ ...TOOLTIPS, strings }, 'Unstable')).toEqual([]);
  });

  it('names the keystone a mod is around, a link to it, in the usual and the advanced view', () => {
    const lines = ['Passives in Radius of Conduit can be Allocated', 'without being connected to your tree'];
    const [first] = buildTooltip(itemInstanceInput(DATA_IN, FROM_NOTHING)!, TOOLTIPS).sections[1]!;

    expect(sections(FROM_NOTHING)[1]).toEqual(lines);
    expect(first![1]).toEqual({ text: 'Conduit', colour: 'magic', underline: true, passive: 33979 });
    expect(sections(FROM_NOTHING, { advanced: true })[1]!.map((line) => line.replace(/^UniqueU/, ''))).toEqual(lines);
    // Its definition's range, which item-core lets the keystone be in: its ends are no passives.
    expect(sections(FROM_NOTHING, { advanced: true, explicits: [{ ...AROUND, ranges: [[0, 65535], [1000, 1000]] }] })[1]!.map((line) => line.replace(/^UniqueU/, ''))).toEqual(lines);
    // One the passives lack: its mod is left out.
    expect(buildTooltip(itemInstanceInput(DATA_IN, jewel({ explicits: [{ id: 'Around', values: [7, 1000] }] }))!, TOOLTIPS).problems).toMatchObject([{ code: 'unknown-id', id: '7' }]);
  });

  it("writes whom a mod gives its stats, the lines of each together as the item has its mods, none of them summed", () => {
    const given = ['NotableLife', 'Life', 'SmallLife', 'NotableLife'].map((id, i) => ({ id, values: [i + 1] }));

    expect(sections(jewel({ explicits: given }))[1]).toEqual([
      'Notable Passive Skills in Radius also grant +5 to maximum Life', '+2 to maximum Life', 'Small Passive Skills in Radius also grant +3 to maximum Life',
    ]);
    // Not rolled: their whole range, as the mod has it.
    expect(sections(jewel(), { explicits: ['SmallLife'] })[1]).toEqual(['Small Passive Skills in Radius also grant base_maximum_life (1-9)']);
    expect(sections(jewel({ explicits: [given[0]!] }), { advanced: true })[1]).toEqual(['PrefixNotable Passive Skills in Radius also grant +1(1-9) to maximum Life']);
  });
});

describe('jewelInfo', () => {
  it('has no line for a keystone not picked yet, as newUnique leaves it, and its size all the same', () => {
    const uniques = [{ unique: 'From Nothing', base: 'Diamond', explicits: [{ id: 'Around', rolls: [[0, 65535], [1000, 1000]] as const }] }];
    const fresh = newUnique({ ...DATA_IN, uniques }, 'From Nothing');

    expect(fresh.explicits).toEqual([{ id: 'Around', values: [0, 1000] }]);
    expect(jewelInfo({ ...DATA_IN, uniques }, TOOLTIPS, fresh)).toMatchObject({ mods: [], radius: 'Small' });
    expect(sections(fresh)[0]).toEqual(['Jewel', 'Limited to: 1', 'Radius: Small']);
  });

  it('gives the jewel of a socket: its name, base, rarity, plain lines and size', () => {
    expect(jewelInfo(DATA_IN, TOOLTIPS, FROM_NOTHING)).toEqual({
      name: 'From Nothing', rarity: 'UNIQUE', base: 'Diamond', baseName: 'Diamond', radius: 'Small',
      mods: ['Passives in Radius of Conduit can be Allocated', 'without being connected to your tree'],
    });
    expect(jewelInfo(DATA_IN, TOOLTIPS, jewel({ explicits: [{ id: 'Life', values: [5] }], enchants: [{ id: 'Life', values: [2] }] }))).toEqual({
      name: 'Diamond', baseName: 'Diamond', rarity: 'RARE', base: 'Diamond', mods: ['+2 to maximum Life', '+5 to maximum Life'],
    });
  });

  it('gives none for an item that is not a jewel or not in the data', () => {
    expect(jewelInfo(DATA_IN, TOOLTIPS, jewel({ base: 'Iron Hat' }))).toBeNull();
    expect(jewelInfo(DATA_IN, TOOLTIPS, jewel({ base: 'Gone' }))).toBeNull();
    expect(jewelInfo(DATA_IN, TOOLTIPS, jewel({ unique: 'Gone', rarity: 'unique' }))).toBeNull();
    // A kind of quality the data lacks, which its tooltip would throw for.
    expect(jewelInfo(DATA_IN, TOOLTIPS, jewel({ base: 'Iron Hat', quality: 20, qualityType: 'Mana' }))).toBeNull();
  });

  it('has the same from the part of the data the item needs, with the keystone it names', () => {
    const part = instanceData(DATA_IN, [FROM_NOTHING]);

    expect(part.passives).toEqual({ 33979: { name: 'Conduit' } });
    expect(jewelInfo(part, TOOLTIPS, FROM_NOTHING)).toEqual(jewelInfo(DATA_IN, TOOLTIPS, FROM_NOTHING));
    // Without descriptions too, which an app may keep apart.
    const { items, augments, mods, passives } = DATA_IN;

    expect(instanceData({ items, augments, mods, passives: passives! }, [FROM_NOTHING]).passives).toEqual({ 33979: { name: 'Conduit' } });
  });
});

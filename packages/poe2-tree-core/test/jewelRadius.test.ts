import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import { jewelRadius } from '../src/index.js';
import type { JewelInfo, JewelRadii, JewelRadiusArt, TreeData } from '../src/index.js';

const art = (name: string): JewelRadiusArt => ({ circles: [`${name}1`, `${name}2`], inverse: [`${name}i1`, `${name}i2`] });

/** Four of the game's sizes, their radii times 0.84. */
const RADII: JewelRadii = {
  sizes: [
    { id: 'Small', name: 'Small', radius: 840, ringInner: 672, ringOuter: 924 },
    { id: 'Medium', name: 'Medium', radius: 966, ringInner: 924, ringOuter: 1176 },
    { id: 'VeryLarge', name: 'Very Large', radius: 1260, ringInner: 1386, ringOuter: 1638 },
    { id: 'Massive', name: 'Massive', radius: 2016, ringInner: 1512, ringOuter: 1764 },
  ],
  bases: { 'Metadata/Items/Jewels/JewelRadiusStr': 'Small' },
  art: { Default: art('d'), Templar: art('t'), Kalguuran: art('k'), Abyss: art('a') },
};

const RAW = {
  classes: [],
  groups: {},
  nodes: {
    1: { skill: 1, name: 'Conduit', isKeystone: true },
    2: { skill: 2, name: 'Conduit of Life', stats: ['+10 to maximum Life'] },
    3: { skill: 3, name: 'Baryanic Leylines', stats: ['Non-Unique Time-Lost Jewels have 40% increased radius'] },
  },
  jewelRadii: RADII,
  min_x: 0,
  min_y: 0,
  max_x: 0,
  max_y: 0,
} as unknown as GggTreeJson;

const data: TreeData = normalizeGggTree(RAW, '1_0');

const jewel = (over: Partial<JewelInfo> = {}): JewelInfo => ({ name: 'Test', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelRadiusStr', mods: [], ...over });

describe('jewelRadius', () => {
  it("takes a Time-Lost jewel's size from its base", () => {
    expect(jewelRadius(data, jewel())).toEqual({ radius: 840, art: art('d') });
  });

  it('takes the size a prefix names, keyword links and case aside', () => {
    expect(jewelRadius(data, jewel({ mods: ['+5 to Life', 'Upgrades [Radius] to very large'] }))?.radius).toBe(1260);
  });

  it('takes what the "Radius:" line says before anything else', () => {
    expect(jewelRadius(data, jewel({ radius: 'Medium', mods: ['Upgrades Radius to Very Large'] }))?.radius).toBe(966);
    expect(jewelRadius(data, jewel({ base: 'Metadata/Items/Jewels/JewelTimeless', rarity: 'UNIQUE', radius: 'Very Large' }))?.radius).toBe(1260);
  });

  it('gives none for a jewel without a radius, one of an unknown size and one of a name every object has', () => {
    expect(jewelRadius(data, jewel({ base: 'Metadata/Items/Jewels/JewelStr' }))).toBeNull();
    expect(jewelRadius(data, jewel({ base: 'Metadata/Items/Jewels/JewelDiamond', radius: 'Variable' }))).toBeNull();
    expect(jewelRadius(data, jewel({ base: 'constructor' }))).toBeNull();
    expect(jewelRadius(data, jewel({ mods: ['Only affects Passives in Tiny Ring'], base: 'Metadata/Items/Jewels/JewelDiamond' }))).toBeNull();
  });

  it("gives none on a tree without the sizes, as GGG's export is", () => {
    const rest = { ...RAW };

    delete rest.jewelRadii;
    expect(jewelRadius(normalizeGggTree(rest, '1_0'), jewel())).toBeNull();
  });

  it('gives a ring its two edges', () => {
    const ring = jewel({ rarity: 'UNIQUE', base: 'Metadata/Items/Jewels/JewelDiamond', radius: 'Variable', mods: ['Only affects Passives in Massive Ring'] });

    expect(jewelRadius(data, ring)).toEqual({ radius: 1764, innerRadius: 1512, art: art('d') });
  });

  it('puts the circle around the keystone the jewel names, and gives none when the tree lacks it', () => {
    const around = (name: string) =>
      jewel({ rarity: 'UNIQUE', base: 'Metadata/Items/Jewels/JewelDiamond', radius: 'Small', mods: [`Passives in Radius of ${name} can be Allocated\nwithout being connected to your tree`] });

    expect(jewelRadius(data, around('Conduit'))).toEqual({ radius: 840, keystone: 1, art: art('d') });
    expect(jewelRadius(data, around('Conduit of Life'))).toBeNull();
  });

  it('enlarges a non-unique Time-Lost jewel by the allocated passive, and no other', () => {
    const allocation = { allocated: [3] };

    expect(jewelRadius(data, jewel(), allocation)?.radius).toBe(1176);
    expect(jewelRadius(data, jewel(), { allocated: [2] })?.radius).toBe(840);
    expect(jewelRadius(data, jewel({ rarity: 'UNIQUE' }), allocation)?.radius).toBe(840);
    expect(jewelRadius(data, jewel({ base: 'Metadata/Items/Jewels/JewelDiamond', radius: 'Small' }), allocation)?.radius).toBe(840);
  });

  it("draws a timeless jewel with its conqueror's art", () => {
    const conquered = (by: string) =>
      jewelRadius(data, jewel({ rarity: 'UNIQUE', base: 'Metadata/Items/Jewels/JewelTimeless', radius: 'Very Large', mods: [`Remembrancing 100 songworthy deeds\nPassives in radius are Conquered by the ${by}`] }))?.art;

    expect(conquered('Kalguur')).toEqual(art('k'));
    expect(conquered('Abyssals')).toEqual(art('a'));
    expect(conquered('Templars')).toEqual(art('t'));
    expect(conquered('Unknown')).toEqual(art('d'));
  });
});

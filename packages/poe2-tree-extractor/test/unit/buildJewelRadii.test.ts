import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildJewelRadii } from '../../src/buildJewelRadii';

import { JEWEL_RADII_TABLES } from './jewelRadiiTables';

const set = (Id: string, name: string): TableRow => ({ Id, Circle1: `${name}1`, Circle2: `${name}2`, Inverse1: `${name}i1`, Inverse2: `${name}i2` });

const TABLES: Record<string, TableRow[]> = {
  ...JEWEL_RADII_TABLES,
  Stats: [{ Id: 'life' }, { Id: 'local_jewel_effect_base_radius' }],
  Mods: [{ Stat1: 0, Stat1Value: [1000, 1000] }, { Stat1: 1, Stat1Value: [1000, 1000] }],
  BaseItemTypes: [
    { Id: 'Metadata/Items/Jewels/JewelStr', Name: 'Ruby', Implicit_Mods: [] },
    { Id: 'Metadata/Items/Jewels/JewelRadiusStr', Name: 'Time-Lost Ruby', Implicit_Mods: [0, 1] },
    { Id: 'Metadata/Items/Belts/Belt', Name: 'Belt', Implicit_Mods: [0] },
    { Id: 'Metadata/Items/Unnamed', Name: '', Implicit_Mods: [1] },
  ],
  PassiveJewelRadiiArt: [set('Vaal', 'v'), set('Default', 'd'), set('MTXTimelessJewel', 'm')],
  AlternateTreeArt: [{ JewelRadiiArt: null }, { JewelRadiiArt: 0 }, { JewelRadiiArt: 1 }],
};

const source = (tables: Record<string, TableRow[]>): GgpkSource => ({
  table: (name) => Promise.resolve(tables[name] ?? []),
  file: () => Promise.resolve(null),
});

describe('buildJewelRadii', () => {
  it('scales the sizes to tree coordinates and names them as an item does', async () => {
    const { sizes } = await buildJewelRadii(source(TABLES));

    expect(sizes).toEqual([{ id: 'Small', name: 'Small', radius: 840, ringInner: 672, ringOuter: 924 }]);
  });

  it('lists the bases whose implicit sets a radius, by id', async () => {
    expect((await buildJewelRadii(source(TABLES))).bases).toEqual({ 'Metadata/Items/Jewels/JewelRadiusStr': 'Small' });
  });

  it("gives the default art and the conquerors', not the microtransactions'", async () => {
    expect((await buildJewelRadii(source(TABLES))).art).toEqual({
      Default: { circles: ['d1', 'd2'], inverse: ['di1', 'di2'] },
      Vaal: { circles: ['v1', 'v2'], inverse: ['vi1', 'vi2'] },
    });
  });

  it('fails on a base of a size the table lacks, and on a missing constant', async () => {
    await expect(buildJewelRadii(source({ ...TABLES, Mods: [{ Stat1: null, Stat1Value: [0, 0] }, { Stat1: 1, Stat1Value: [5, 5] }] }))).rejects.toThrow(
      'Time-Lost Ruby: no PassiveJewelRadii row has the radius 5',
    );
    await expect(buildJewelRadii(source({ ...TABLES, GameConstants: [] }))).rejects.toThrow('GameConstants has no row PassiveTreeJewelDistanceMultiplier');
  });

  it('fails on tables decoded without the columns it needs, and on a renamed stat', async () => {
    await expect(buildJewelRadii(source({ ...TABLES, BaseItemTypes: [{ Id: 'Metadata/Items/Jewels/JewelRadiusStr', Name: 'Time-Lost Ruby' }] }))).rejects.toThrow('missing required field "Implicit_Mods"');
    await expect(buildJewelRadii(source({ ...TABLES, BaseItemTypes: [{ Name: 'Time-Lost Ruby', Implicit_Mods: [] }] }))).rejects.toThrow('missing required field "Id"');
    await expect(buildJewelRadii(source({ ...TABLES, Mods: [{ Stat1: 1 }] }))).rejects.toThrow('missing required field "Stat1Value"');
    await expect(buildJewelRadii(source({ ...TABLES, Stats: [{ Id: 'life' }] }))).rejects.toThrow('Stats has no row local_jewel_effect_base_radius');
  });
});

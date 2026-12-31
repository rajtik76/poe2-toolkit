/** Rows as the game writes them with columns left out: each builder falls back to a plain value, never throws or invents one. */

import type { GgpkSource, RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { decodePng } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildItemIcons } from '../src/buildIcons';
import { buildItems } from '../src/buildItems';
import { withIds } from './ids';

const TABLES: Record<string, TableRow[]> = withIds({
  BaseItemTypes: [
    { Unmodifiable: false, Name: 'Plain Sword', ItemClass: 0, ItemVisualIdentity: 0 },
    { Name: 'Classless', ItemClass: null, ItemVisualIdentity: 0 },
    { Name: 'Ghost Class', ItemClass: 99, ItemVisualIdentity: 0 },
    { Name: 'Nameless Class', ItemClass: 1, ItemVisualIdentity: 0 },
    { Name: 'Bare Shield', ItemClass: 0, ItemVisualIdentity: 0 },
    { Name: 'Bare Bow', ItemClass: 0, ItemVisualIdentity: 0 },
    { Name: 'Bare Sceptre', ItemClass: 0, ItemVisualIdentity: 0 },
  ],
  ItemClasses: [{ Id: 'One Hand Sword', ItemClassCategory: 0, CanBeCorrupted: true, CanBeFractured: true }, {}],
  // A link with no shown text: the label is the key, the markup is kept.
  ItemClassCategories: [{ Text: '[Sword]' }],
  AttributeRequirements: [{ ReqStr: 9 }], // no BaseItemType -> skipped
  ShieldTypes: [{ BaseItemType: 4 }], // shield-only base, Block omitted
  WeaponTypes: [{ BaseItemType: 5 }], // every column omitted
  ItemSpirit: [{ BaseItemType: 6 }], // SpiritGranted omitted
  ItemVisualIdentity: [{}, { Id: '_Odd', DDSFile: 'Art/2DItems/odd.dds' }, { Id: 'Blank' }],
  FlavourText: [
    // An id that opens with the separator keeps itself as the key.
    { Id: '_Odd', Text: 'Odd one.' },
    // Only blank lines: no flavour text, not an empty list.
    { Id: 'Blank', Text: ' \r\n  ' },
  ],
  UniqueStashLayout: [
    {}, // no WordsKey -> skipped
    { WordsKey: 0 }, // no art, no stash category
    { WordsKey: 1, ItemVisualIdentityKey: 9, UniqueStashTypesKey: 9 }, // both keys past their tables
    { WordsKey: 2, ItemVisualIdentityKey: 0, UniqueStashTypesKey: 0 }, // art row and category row with no columns
    { WordsKey: 3, ItemVisualIdentityKey: 1 },
    { WordsKey: 4, ItemVisualIdentityKey: 2 },
  ],
  Words: [
    { Text: 'Bare Unique', Text2: 'Bare Unique' },
    { Text: 'Lost Unique', Text2: 'Lost Unique' },
    { Text: 'Hollow Unique', Text2: 'Hollow Unique' },
    { Text: 'Odd Unique', Text2: 'Odd Unique' },
    { Text: 'Blank Unique', Text2: 'Blank Unique' },
  ],
  UniqueStashTypes: [{}],
});

const source: GgpkSource = {
  table: (name: string) => Promise.resolve(TABLES[name] ?? []),
  file: () => Promise.resolve(null),
};

describe('buildItems with columns left out', () => {
  it('leaves the class of a base without one, with one past the table or with no id, null', async () => {
    const items = await buildItems(source);

    expect(items.Classless).toMatchObject({ itemClass: null, classLabel: null, gearCategory: null, classFlags: [], canBeCorrupted: null, canBeTwiceCorrupted: null });
    expect(items['Ghost Class']).toMatchObject({ itemClass: null, classLabel: null });
    expect(items['Nameless Class']).toMatchObject({ itemClass: null, classLabel: null });
  });

  it("labels a class by the key of a link that has no shown text, keeping the markup", async () => {
    const items = await buildItems(source);

    expect(items['Plain Sword']).toMatchObject({ itemClass: 'One Hand Sword', classLabel: 'Sword', classLabelMarkup: '[Sword]' });
  });

  it('skips a requirement row without a base and gives the base zero requirements', async () => {
    const items = await buildItems(source);

    expect(items['Plain Sword']?.req).toEqual({ str: 0, dex: 0, int: 0 });
  });

  it('defaults every stat a row leaves out to 0', async () => {
    const items = await buildItems(source);

    expect(items['Bare Shield']?.armour).toEqual({ armour: 0, evasion: 0, energyShield: 0, ward: 0, block: 0 });
    expect(items['Bare Bow']?.weapon).toEqual({ damageMin: 0, damageMax: 0, critical: 0, attackTime: 0, rangeMax: 0, reloadTime: 0 });
    expect(items['Bare Sceptre']?.spirit).toBe(0);
  });

  it('keeps a unique without art or stash category, with its icon, category and flavour text null', async () => {
    const items = await buildItems(source);

    for (const name of ['Bare Unique', 'Lost Unique', 'Hollow Unique']) {
      expect(items[name]).toMatchObject({ rarity: 'unique', icon: null, category: null, gearCategory: null, twoHanded: false, flavourText: null });
    }
  });

  it('finds the flavour text of an art id that opens with the separator, and none where its lines are blank', async () => {
    const items = await buildItems(source);

    expect(items['Odd Unique']).toMatchObject({ icon: 'Art/2DItems/odd.dds', flavourText: ['Odd one.'] });
    expect(items['Blank Unique']?.flavourText).toBeNull();
  });
});

describe('buildItemIcons with transparent frames', () => {
  it('composites a pixel empty in both flask frames to a transparent black one', async () => {
    const flaskPath = 'Art/2DItems/Flasks/Basetypes/FlaskLife01.dds';
    // A 3x1 sheet, three frames of one pixel, every one fully transparent.
    const sheet: RgbaImage = { width: 3, height: 1, rgba: new Uint8Array(3 * 4) };
    const withDds: GgpkSource & { dds(path: string): Promise<RgbaImage | null> } = {
      table: () => Promise.resolve([]),
      file: () => Promise.resolve(null),
      dds: () => Promise.resolve(sheet),
    };
    const data = { 'Empty Flask': { icon: flaskPath, grantedSkills: [] } } as unknown as Parameters<typeof buildItemIcons>[1];

    const { icons } = await buildItemIcons(withDds, data);
    const decoded = decodePng(icons['Art/2DItems/Flasks/Basetypes/FlaskLife01.png']!);

    expect(decoded.width).toBe(1);
    expect([...decoded.rgba]).toEqual([0, 0, 0, 0]);
  });
});

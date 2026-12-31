/** paperdoll-scene on the real data: the extractors' output of a local GGPK extract. Skipped without one. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { newItem, newUnique, socket, socketJewel } from '@poe2-toolkit/item-core';
import { buildItems } from '@poe2-toolkit/item-extractor';
import { buildMods } from '@poe2-toolkit/mod-extractor';
import { charmSlots } from '@poe2-toolkit/paperdoll-core';
import { buildPaperdoll } from '@poe2-toolkit/paperdoll-extractor';
import { buildRunes } from '@poe2-toolkit/rune-extractor';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildScene } from '../src/index';
import type { PaperdollSceneData } from '../src/index';

/** The bases of the items, by the game's id. */
const BASES = {
  VaalCuirass: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8',
  Garment: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase',
  Diamond: 'Metadata/Items/Jewels/JewelDiamond',
  Ruby: 'Metadata/Items/Jewels/JewelStr',
  RawhideBelt: 'Metadata/Items/Belts/FourBelt1',
  MakeshiftCrossbow: 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1',
  GlassShank: 'Metadata/Items/Weapons/OneHandWeapons/Daggers/FourDagger1',
} as const;

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'CustomSocketArt.json')) && existsSync(join(TABLES_DIR, 'ItemBoxPaperDollInventoryLayout.json'));
}

describe.skipIf(!available())('paperdoll-scene on the real data', () => {
  let data: PaperdollSceneData;
  let core: Parameters<typeof newItem>[0];

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') });
    const [layout, items, augments, mods] = await Promise.all([buildPaperdoll(source), buildItems(source), buildRunes(source), buildMods(source)]);

    data = { layout, items, augments, mods };
    core = { items, augments, mods };
  });

  it("draws a body armour with two runes as the game does: the art filling the slot, each rune's own socket art", () => {
    const armour = socket(core, socket(core, newItem(core, BASES.VaalCuirass, 'rare'), 0, 'Metadata/Items/SoulCores/RuneEnhance'), 1, 'Metadata/Items/SoulCores/RuneFire');
    const slot = buildScene(data, { BodyArmour1: armour }).slots.find((each) => each.id === 'BodyArmour1')!;

    expect(slot.item).toMatchObject({ x: 408, y: 238, width: 156, height: 234 });
    expect(slot.item?.sockets.map((each) => [each.x + each.width / 2, each.y + each.height / 2, each.art])).toEqual([
      [445, 350, 'Art/2DArt/UIImages/InGame/RuneSocketFilled'],
      [523, 350, data.augments['Metadata/Items/SoulCores/RuneFire']!.socketArtShown],
    ]);
  });

  it('draws Tabula Rasa with its six jewel sockets in a block of two by three, each jewel its fill', () => {
    const jewel = (base: string) => ({ base, rarity: 'rare' as const, sockets: [] });
    const defined = { ...core, uniques: [{ unique: 'Tabula Rasa', base: BASES.Garment, jewelSockets: 6, explicits: [{ id: 'RemoveStatsFromTabulaRasa' }] }] };
    let tabula = newUnique(defined, 'Tabula Rasa');

    tabula = socketJewel(core, socketJewel(core, tabula, 0, jewel(BASES.Ruby)), 3, jewel(BASES.Diamond));
    const slot = buildScene(data, { BodyArmour1: tabula }).slots.find((each) => each.id === 'BodyArmour1')!;
    const fill = (name: string) => `Art/2DArt/UIImages/InGame/JewelSocketFilled${name}`;

    expect(slot.item?.image).toBe(data.items['Tabula Rasa']!.icon);
    expect(slot.item?.sockets).toEqual([]);
    expect(slot.item?.jewelSockets.map((each) => [each.x + each.width / 2, each.y + each.height / 2, each.art])).toEqual([
      [445, 272, fill('Red')],
      [523, 272, null],
      [445, 350, null],
      [523, 350, fill('Diamond')],
      [445, 428, null],
      [523, 428, null],
    ]);
  });

  it("opens a base belt's charm slots by its implicit, at most three", () => {
    expect(charmSlots(data, newItem(core, BASES.RawhideBelt, 'rare'))).toBe(3);
    expect(charmSlots(data, { ...newItem(core, BASES.RawhideBelt, 'rare'), implicits: [{ id: 'BeltImplicitCharmSlots3', values: [1] }] })).toBe(1);
  });

  it('puts a crossbow in the main hand and a dagger in the off hand, a crossbow nowhere in the off hand', () => {
    const scene = buildScene(data, {
      Weapon1: newItem(core, BASES.MakeshiftCrossbow, 'normal'),
      Offhand1: newItem(core, BASES.MakeshiftCrossbow, 'normal'),
      Offhand2: newItem(core, BASES.GlassShank, 'normal'),
    });

    expect(scene.slots.find((slot) => slot.id === 'Offhand1')?.problem).toBe('slot');
    expect(scene.slots.find((slot) => slot.id === 'Weapon1')?.item?.image).toBe(data.items[BASES.MakeshiftCrossbow]!.icon);
    expect(scene.otherSetSlots.find((slot) => slot.side === 'offhand')?.item?.image).toBe(data.items[BASES.GlassShank]!.icon);
  });
});

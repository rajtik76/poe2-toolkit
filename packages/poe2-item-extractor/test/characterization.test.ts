/** Characterization test: rebuild item data from a real GGPK extract and assert it reproduces the deployed golden `items.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildItems } from '../src/buildItems';
import type { ItemData } from '../src/buildItems';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_ITEMS = join(GOLDEN, 'items.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/** Fields newer than the golden data, compared on their own: the class label, the implicit mods, a flask's values, the granted skills. */
function withoutNewer(item: ItemData[string]): object {
  const older: Partial<ItemData[string]> = { ...item };

  delete older.classLabel;
  delete older.classLabelMarkup;
  delete older.implicits;
  delete older.flask;
  delete older.grantedSkills;
  delete older.gearCategory;

  return older;
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'BaseItemTypes.json')) && existsSync(GOLDEN_ITEMS);
}

describe.skipIf(!available())('items 1:1 against the deployed golden', () => {
  let built: ItemData;
  let golden: ItemData;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildItems(source);
    golden = JSON.parse(readFileSync(GOLDEN_ITEMS, 'utf8')) as ItemData;
  });

  it('reproduces every base exactly', () => {
    // Compared item by item, naming the ones that differ: a diff of the whole map would not fit in memory.
    expect(Object.keys(built)).toEqual(Object.keys(golden));
    expect(Object.keys(built).filter((name) => !isDeepStrictEqual(withoutNewer(built[name]!), withoutNewer(golden[name]!)))).toEqual([]);
  });

  it("labels a base by its class as the game's item tooltip does", () => {
    expect(built['Crude Bow']).toMatchObject({ classLabel: 'Bow', classLabelMarkup: '[Bow]' });
    expect(built['Wrapped Quarterstaff']).toMatchObject({ classLabel: 'Quarterstaff', classLabelMarkup: '[Quarterstaff]' });
    expect(built['Rusted Cuirass']).toMatchObject({ classLabel: 'Body Armour' });
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.classLabel !== null)).toEqual([]);
  });

  it("gives every belt its charm slots, as the game shows them, where its data has none (Path of Building's rule)", () => {
    expect(built['Heavy Belt']?.implicits).toEqual(['BeltImplicitIncreasedStunThreshold1', 'BeltImplicitCharmSlots3']);
    // A belt with its own charm slot implicit keeps it alone.
    expect(built['Stalking Belt']?.implicits).toEqual(['BeltImplicitCharmSlots1', 'BeltImplicitBootsSocket1']);
    expect(Object.values(built).filter((item) => item.itemClass === 'Belt' && !item.implicits.some((id) => id.startsWith('BeltImplicitCharmSlots')))).toEqual([]);
  });

  it("gives a flask and a charm the game's values: recovery, duration, charges, a charm's effect", () => {
    expect(built['Lesser Life Flask']?.flask).toEqual({ kind: 'life', recovery: 50, duration: 30, chargesUsed: 10, chargesMax: 60, buff: null });
    expect(built['Greater Mana Flask']?.flask).toMatchObject({ kind: 'mana', recovery: 90, duration: 25 });
    expect(built['Ruby Charm']?.flask).toEqual({
      kind: 'charm',
      recovery: 0,
      duration: 40,
      chargesUsed: 20,
      chargesMax: 40,
      buff: {
        stats: [{ stat: 'base_fire_damage_resistance_%', value: 25 }],
        lines: ['+25% to Fire Resistance'],
        linesMarkup: ['+25% to [Resistances|Fire Resistance]'],
      },
    });
    // As the game writes it, through the charms' own descriptions.
    expect(built['Thawing Charm']?.flask?.buff?.lines).toEqual(['Grants Immunity to Freeze']);
    expect(Object.values(built).filter((item) => item.flask !== null).length).toBe(32);
  });

  it('gives a sceptre, a staff and a wand the skill it grants, named as the game names it', () => {
    expect(built['Rattling Sceptre']?.grantedSkills).toEqual([
      {
        gem: 'SkillGemSkeletalWarriorWeaponSkill',
        name: 'Skeletal Warrior Minion',
        icon: 'Art/2DArt/SkillIcons/WitchWarriorSkeleton.dds',
        maxLevel: 20,
        source: 'inherent',
        offHandOnly: false,
      },
    ]);
    expect(built['Ashen Staff']?.grantedSkills.map((skill) => skill.name)).toEqual(['Firebolt']);
    expect(built['Lament Amulet']?.grantedSkills.length).toBeGreaterThan(1);
    expect(built['Iron Ring']?.grantedSkills).toEqual([]);
  });

  it("gives a shield, a buckler, a sword, a spear and a trap the skill of its implicit display mod", () => {
    const skill = (name: string) => built[name]?.grantedSkills.map(({ name: shown, source, offHandOnly }) => ({ shown, source, offHandOnly }));

    expect(skill('Sigil Crest Shield')).toEqual([{ shown: 'Raise Shield', source: 'implicit', offHandOnly: false }]);
    expect(skill('Wooden Buckler')).toEqual([{ shown: 'Parry', source: 'implicit', offHandOnly: false }]);
    expect(skill('Shortsword')).toEqual([{ shown: 'Parry', source: 'implicit', offHandOnly: true }]);
    expect(skill('Hunting Spear')).toEqual([{ shown: 'Spear Throw', source: 'implicit', offHandOnly: false }]);
  });

  it('gives gear its category, a base by its class in the uniques\' vocabulary, and nothing else one', () => {
    const gear = (name: string) => built[name]?.gearCategory;

    expect(['Heavy Belt', 'Sigil Crest Shield', 'Arced Blade', 'Withered Wand', 'Ultimate Life Flask', 'Stone Charm', "Meginord's Girdle"].map(gear)).toEqual([
      'Belt', 'Shield', 'Sword', 'Wand', 'Life Flask', 'Charm', 'Belt',
    ]);
    // Every category a unique of gear has, some base has too: the two vocabularies meet.
    const ofBases = new Set(Object.values(built).filter((item) => item.rarity === 'normal').map((item) => item.gearCategory));
    const ofUniques = new Set(Object.values(built).filter((item) => item.rarity === 'unique').map((item) => item.gearCategory));

    expect([...ofUniques].filter((category) => category !== null && !ofBases.has(category))).toEqual([]);
    expect(Object.values(built).filter((item) => item.itemClass === 'StackableCurrency' && item.gearCategory !== null)).toEqual([]);
    // A two-handed base meets the two-handed uniques: the stash files those under the one-handed category.
    expect([built['Brain Rattler']?.gearCategory, built['Hrimnor\'s Hymn']?.gearCategory]).toEqual(['Mace', 'Mace']);
    expect(Object.values(built).filter((item) => item.rarity === 'normal' && item.itemClass === 'Two Hand Mace').every((item) => item.gearCategory === 'Mace')).toBe(true);
  });

  it('gives a base its implicit mods, a unique none', () => {
    expect(built['Iron Ring']?.implicits).toEqual(['RingImplicitPhysicalDamage1']);
    expect(built['Crude Bow']?.implicits).toEqual([]);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.implicits.length > 0)).toEqual([]);
  });
});

/** The attributes and the resistances of a real character as the game's character panel shows them. Skipped without a local GGPK extract. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import { buildItems } from '@poe2-toolkit/item-extractor';
import { buildMods } from '@poe2-toolkit/mod-extractor';
import { buildRunes } from '@poe2-toolkit/rune-extractor';
import { treeStats } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, TreeData } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { buildTree } from '@poe2-toolkit/tree-extractor';
import { beforeAll, describe, expect, it } from 'vitest';

import { characterAttributes, characterResistances, equipmentStats } from '../src/index';
import type { DollSlot, EquipmentStatsData } from '../src/index';

/** The bases of the items, by the game's id. */
const BASES = {
  ShieldedHelm: 'Metadata/Items/Armours/Helmets/FourHelmetStrDex5',
  LizardscaleBoots: 'Metadata/Items/Armours/Boots/FourBootsDex5',
  RoaringStaff: 'Metadata/Items/Weapons/TwoHandWeapons/Staves/FourStaff10',
  SiphoningWand: 'Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand4',
  HardenedBracers: 'Metadata/Items/Armours/Gloves/FourGlovesDex7',
  TopazRing: 'Metadata/Items/Rings/FourRing5',
  RawhideBelt: 'Metadata/Items/Belts/FourBelt1',
  RubyRing: 'Metadata/Items/Rings/FourRing3',
  BloodstoneAmulet: 'Metadata/Items/Amulets/FourAmulet7',
  ImperialRobe: 'Metadata/Items/Armours/BodyArmours/FourBodyInt11',
} as const;

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(fileURLToPath(new URL('../../../', import.meta.url)), '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const available = existsSync(join(TABLES_DIR, 'PassiveSkills.json')) && existsSync(join(EXTRACT, 'config.json'));

const picks = <T>(pick: T, nodes: readonly number[]): Record<number, T> => Object.fromEntries(nodes.map((node) => [node, pick]));

/** A Blood Mage of level 57 (1.0.1.2.3), its tree with the quest rewards. */
const ALLOCATION: Omit<BuildAllocation, 'classId'> = {
  ascendId: 'Witch2',
  allocated: [
    1433, 1543, 1755, 3251, 4059, 4739, 4810, 4847, 5501, 6294, 6490, 7782, 7855, 8415, 8569, 8631, 8831, 8938, 9654, 10131, 10382, 11672, 12778, 13696,
    14082, 14096, 14294, 14354, 14934, 15287, 15618, 18845, 19125, 19240, 21984, 22290, 22820, 23416, 24483, 25557, 26282, 26563, 29502, 30762, 30979,
    31238, 32367, 32404, 32660, 33229, 33254, 34058, 34570, 36302, 39037, 39130, 39567, 41029, 41645, 41965, 44293, 44495, 44733, 46034, 46213, 46358,
    47177, 48343, 48530, 48552, 48736, 48805, 49123, 49308, 50755, 51184, 52429, 52660, 53975, 54447, 55104, 56935, 57710, 58930, 59342, 59376, 59822,
    61559, 61905, 61963, 62388, 64768, 64996,
  ],
  attributeChoices: {
    ...picks('dex' as const, [1433, 11672, 31238, 34058, 39037, 46358, 47177, 48552, 59376]),
    ...picks('int' as const, [3251, 4059, 10131, 10382, 19240, 25557, 30979, 41029, 44495, 44733, 46034, 48736]),
    ...picks('str' as const, [8569, 56935, 57710]),
  },
  variantChoices: { 7855: 47471, 22820: 59392, 30762: 24890, 52660: 1322, 61559: 37405, 61963: 53541, 64768: 37114 },
};

/** A worn item as the sums need it, a rare whatever it is in the game. */
const item = (base: string, ...mods: [id: string, value: number][]): ItemInstance => ({ base, rarity: 'rare', sockets: [], explicits: mods.map(([id, value]) => ({ id, values: [value] })) });

const SLOTS: DollSlot[] = [
  { id: 'BodyArmour1', inventoryType: 'BodyArmour' },
  { id: 'Gloves1', inventoryType: 'Gloves' },
  { id: 'Belt1', inventoryType: 'Belt' },
  { id: 'Amulet1', inventoryType: 'Amulet' },
  { id: 'Ring1', inventoryType: 'Ring' },
  { id: 'Ring2', inventoryType: 'Ring' },
  { id: 'Helm1', inventoryType: 'Helm' },
  { id: 'Boots1', inventoryType: 'Boots' },
  { id: 'Weapon1', inventoryType: 'Weapon', weaponSet: 1 },
  { id: 'Weapon2', inventoryType: 'Weapon', weaponSet: 2 },
];

describe.skipIf(!available)('a real character', () => {
  let data: EquipmentStatsData;
  let tree: TreeData;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') });

    data = { layout: { slots: SLOTS }, items: await buildItems(source), mods: await buildMods(source), augments: await buildRunes(source) };
    tree = normalizeGggTree((await buildTree(source)) as unknown as GggTreeJson, patch);
  }, 60_000);

  it('has the attributes 32, 70 and 162, as its character panel shows', () => {
    const witch = tree.classes.find(({ name }) => name === 'Witch')!;
    const allocation = { ...ALLOCATION, classId: witch.id };
    // The worn items that have an attribute. The boots and the staff are uniques, here a rare of the base with the same value.
    const equipment = {
      Helm1: item(BASES.ShieldedHelm, ['Intelligence3', 14]),
      Boots1: item(BASES.LizardscaleBoots, ['Dexterity3', 18]),
      Weapon1: item(BASES.RoaringStaff, ['Intelligence6', 30]),
      Weapon2: item(BASES.SiphoningWand, ['Intelligence1', 5]),
    };
    const held = (weaponSet: 1 | 2, more: readonly number[] = []) =>
      characterAttributes({ str: witch.baseStr, dex: witch.baseDex, int: witch.baseInt }, [
        ...treeStats(tree, { ...allocation, allocated: [...allocation.allocated, ...more] }, { weaponSet }),
        ...equipmentStats(data, equipment, { weaponSet }),
      ]);

    expect(held(1).attributes).toEqual({ str: 32, dex: 70, int: 162 });
    expect(held(1).notApplied).toEqual([]);
    // With Insightfulness, 6% increased Intelligence: 171.72, which the game's panel shows as 172. The class's own 15 is raised too.
    expect(held(1, [116]).attributes).toEqual({ str: 32, dex: 70, int: 172 });
    // The staff's 30 for the wand's 5. Not seen in the game.
    expect(held(2).attributes).toEqual({ str: 32, dex: 70, int: 137 });
  });

  it('has the resistances its character panel shows in three areas', () => {
    const allocation = { ...ALLOCATION, classId: tree.classes.find(({ name }) => name === 'Witch')!.id };
    // Every worn item with a resistance.
    const equipment = {
      Gloves1: item(BASES.HardenedBracers, ['LightningResist5', 28], ['ChaosResist5', 21]),
      Ring1: item(BASES.TopazRing, ['FireResist5', 26], ['ColdResist4', 23], ['LightningResist3', 16]),
      Belt1: item(BASES.RawhideBelt, ['ColdResist1', 9], ['LightningResist3', 16], ['ChaosResist4', 19]),
      Helm1: item(BASES.ShieldedHelm, ['ColdResist3', 19], ['LightningResist1', 9]),
      Ring2: item(BASES.RubyRing, ['FireResist4', 24], ['ColdResist4', 22]),
      Amulet1: item(BASES.BloodstoneAmulet, ['AllResistances3', 11], ['FireResist2', 11], ['ChaosResist3', 13]),
      BodyArmour1: item(BASES.ImperialRobe, ['FireResist4', 24], ['ColdResist3', 17], ['ChaosResist5', 22]),
    };
    const implicits = { Ring1: 20, Ring2: 29 };

    for (const [slot, value] of Object.entries(implicits) as [keyof typeof implicits, number][]) {
      equipment[slot].implicits = [{ id: data.items[equipment[slot].base]!.implicits![0]!, values: [value] }];
    }

    const stats = [...treeStats(tree, allocation), ...equipmentStats(data, equipment)];
    const uncapped = (areaPenalty: number) => {
      const { resistances, notApplied } = characterResistances(stats, { areaPenalty });

      expect(notApplied).toEqual([]);
      expect(Object.values(resistances).map(({ value }) => value)).toEqual([75, 75, 75, 75]);

      return Object.values(resistances).map((each) => each.uncapped);
    };

    // Its hideout, Valley of the Titans in Act 2, Plaza of Patrons in Act 5: Fire, Cold, Lightning, Chaos.
    expect(uncapped(0)).toEqual([140, 116, 115, 88]);
    expect(uncapped(10)).toEqual([130, 106, 105, 88]);
    expect(uncapped(40)).toEqual([100, 76, 75, 88]);
  });

  it('knows every stat of the passives, the mods and the augments that changes an attribute or a resistance', () => {
    const named = /(^|_)(strength|dexterity|intelligence|attributes)(_and_(dexterity|intelligence))?($|_\+|_-)/;
    // They name an attribute and change none of the character's.
    const others = /requirement|gem_level|_gem_|display|^map_|monster|heist|_ratio_|fishing|equal_to|satisfy|minions?_|companions|cannot_be|higher_than|_per_(\d+_)?(strength|dexterity|intelligence)|essence_grants|in_radius|inherent_bonus|total_attributes|_(least|over)_\d+_|_per_X_|_is_%_of_/;
    const { augments, mods } = data;
    const passives = [...Object.values(tree.nodes).flatMap((node) => [node, ...(node.options ?? [])]), ...(tree.questRewards ?? []), ...Object.values(tree.jewelPassives ?? {})];
    const stats = new Set([
      ...passives.flatMap(({ statIds = [] }) => statIds),
      ...Object.values(mods).flatMap(({ rolls }) => rolls.map(({ stat }) => stat)),
      ...Object.values(augments).flatMap(({ effectStats = [] }) => effectStats.flatMap((entry) => entry.stats.map(({ stat }) => stat))),
    ]);
    // They change what a passive, a jewel or an item gives, and with it any attribute of theirs.
    const changing = /passives?_(in_radius_)?(effect|does|grant_nothing|applied)|passives_in_radius_(applied|grant_nothing)|copy_stats|nearby_passives_|alternate_tree_version|effect_of_bonuses|(socket|quiver|focus)_(mod_)?effect_\+%|socket_mod_effect|instead_of_you|arcane_archery|_other_ring$/;
    // Their value names a row of a table, and some of its rows give resistances.
    const byRow = /affinity_selection$|mages_legacy_\d/;
    // They name a resistance and change none of the character's own.
    const notOwn = /penetrat|enem|minion|^totems?_|companion|zombie|^allies_|leech|^map_|monster|heist|honour|abyssal_wasting|ignore|resisted_by|_resist_(aura|gem)|exposure|ignites?_|freeze_applies|curse|^support_|^skill_|increased_by_(un|over)capped|lowest_uncapped|_per_(\d+%_|1%_)?(cold|chaos|lightning|fire)_resistance|_per_x_capped|_above_75|also_grants|does_not_apply/;
    const unknown = [...stats].filter((stat) => {
      const met = [{ stat, value: 1 }];
      const attributes = characterAttributes({ str: 0, dex: 0, int: 0 }, met);
      const { resistances, notApplied } = characterResistances(met, { areaPenalty: 1 });
      const inAttributes = attributes.notApplied.length > 0 || Object.values(attributes.breakdown).some(({ flat, increased }) => flat.length + increased.length > 0);
      const inResistances = notApplied.length > 0 || Object.values(resistances).slice(0, 3).some(({ areaPenalty }) => areaPenalty === 0) || Object.values(resistances).some(({ added, addedToMaximum }) => added.length + addedToMaximum.length > 0);

      return (((named.test(stat) && !others.test(stat)) || changing.test(stat)) && !inAttributes) || (((/resist/.test(stat) && !notOwn.test(stat)) || changing.test(stat) || byRow.test(stat)) && !inResistances);
    });

    expect(unknown).toEqual([]);
  });
});

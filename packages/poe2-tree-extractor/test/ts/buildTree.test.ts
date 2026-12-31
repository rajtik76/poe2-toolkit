/** The TypeScript `buildTree` must reproduce the golden `data.json` exactly, serialized the same way the legacy extractor wrote it (`JSON.stringify` with no spacing). */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { ascendancySkills, attributeOptions, buildAscendancySkills, instillableNodes } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildTree  } from '../../src/buildTree';
import type { TreeExport } from '../../src/buildTree';
import { CACHE_DIR, GOLDEN_DIR, PATCH, TABLES_DIR, goldenDataAvailable, inputsAvailable } from '../pipeline';

const GOLDEN_DATA = join(GOLDEN_DIR, 'data.json');

const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

/** The golden data less the newer fields, serialized as the extractor writes it. */
const golden = (): string => JSON.stringify(older(JSON.parse(readFileSync(GOLDEN_DATA, 'utf8')) as TreeExport));

/**
 * The tree less the fields newer than the oldest golden data, which are compared on their own. Both sides lose them, so
 * golden data from before them and golden data from a release that has them compare the same.
 */
const BONUS_ICONS = 'Art/2DArt/UIImages/InGame/PassiveTree/BonusIcons/';

function older(tree: TreeExport): TreeExport {
  const nodes = Object.fromEntries(
    Object.entries(tree.nodes).map(([id, node]) => {
      // The space the data ends some names in, which golden data from before 5.3.0 has.
      const rest = { ...node, name: node.name.trim() };

      delete rest.hideConnection;
      delete rest.statIds;
      delete rest.statValues;
      delete rest.grantedSkill;

      if (rest.variantEffects) {
        rest.variantEffects = rest.variantEffects.map((effect) => {
          const plain = { ...effect };

          delete plain.statIds;
          delete plain.statValues;
          delete plain.grantedSkill;

          return plain;
        });
      }

      return [id, rest];
    }),
  );
  // Golden data from before the options of Traveller's Wisdom has no list of them.
  const extra = new Set(((tree.extraAttributeOptions as TreeExport['extraAttributeOptions'] | undefined) ?? []).map(({ effect }) => effect));
  const skillOverrides = Object.fromEntries(
    Object.entries(tree.skillOverrides).filter(([id]) => !extra.has(Number(id))).map(([id, override]) => {
      const rest = { ...override };

      delete rest['statIds'];
      delete rest['statValues'];
      delete rest['grantedSkill'];

      return [id, rest];
    }),
  );

  const rest: Partial<TreeExport> = { ...tree, nodes, skillOverrides } as TreeExport;

  delete rest.jewelRadii;
  delete rest.questRewards;
  delete rest.jewelPassives;
  delete rest.extraAttributeOptions;

  return rest as TreeExport;
}

describe.skipIf(!inputsAvailable() || !goldenDataAvailable())('buildTree reproduces the golden data.json', () => {
  let tree: TreeExport;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    tree = await buildTree(source);
  });

  it('matches the golden structure', () => {
    expect(JSON.parse(JSON.stringify(older(tree)))).toEqual(JSON.parse(golden()));
  });

  it("gives every class the game's number, not its index", () => {
    expect(tree.classes.map((cls) => [cls.name, cls.integerId])).toEqual([
      ['Witch', 1], ['Ranger', 2], ['Duelist', 3], ['Shadow', 4], ['Warrior', 6], ['Sorceress', 7], ['Huntress', 8], ['Mercenary', 9], ['Monk', 10], ['Druid', 11],
    ]);
  });

  it('gives the extent of the nodes that are on the tree', () => {
    const placed = Object.values(tree.nodes).filter((node) => node.x !== undefined);
    const inside = placed.filter(({ x, y }) => x! >= tree.min_x - 1 && x! <= tree.max_x + 1 && y! >= tree.min_y - 1 && y! <= tree.max_y + 1);

    expect([tree.min_x, tree.min_y, tree.max_x, tree.max_y].every(Number.isFinite)).toBe(true);
    // The override nodes have no place.
    expect(placed.length).toBeLessThan(Object.keys(tree.nodes).length);
    expect(inside).toHaveLength(placed.length);
  });

  it("marks the nodes GGG's export draws no line to, where the older field marked them too", () => {
    const hidden = Object.entries(tree.nodes).filter(([, node]) => node.hideConnection).map(([id]) => id);

    // The 12 Smith of Kitava notables and the Duelist's 7 weapon masteries, as GGG's export has them.
    expect(hidden).toHaveLength(19);
    expect(hidden).toEqual(Object.entries(tree.nodes).filter(([, node]) => node.applyToArmour).map(([id]) => id));
    expect(tree.nodes['13437']?.name).toBe('Weapon Mastery: Conviction');
    expect(hidden).toContain('13437');
  });

  it("ends no name in a space, and gives a recipe to what an amulet is instilled with", () => {
    const instillable = instillableNodes({ nodes: tree.nodes });

    expect(Object.values(tree.nodes).filter((node) => node.name !== node.name.trim())).toEqual([]);
    expect(tree.nodes['37742']?.name).toBe('Shuriken');
    expect(instillable.length).toBeGreaterThan(900);
    expect(instillable.map((node) => node.name)).toContain("Zarokh's Gift");
  });

  it('gives the stats behind the lines by id, on a node and a variant pick', () => {
    expect(tree.nodes['32349']).toMatchObject({ name: "Giant's Blood", statIds: ['keystone_giants_blood'] });
    expect(tree.nodes['34785']).toMatchObject({ name: 'Unfurled Finger', statIds: ['enable_ring_slot_3'] });
    expect(tree.nodes['50042']?.statIds).toEqual(['enable_third_weapon_set', 'global_weapon_attribute_requirements_+%']);
    // A node of no stats has none.
    expect(Object.values(tree.nodes).some((node) => node.statIds?.length === 0)).toBe(false);
  });

  it('gives what each stat is worth beside its id, wherever it gives the ids', () => {
    const picks = Object.values(tree.nodes).flatMap((node) => node.variantEffects ?? []);
    const all = [...Object.values(tree.nodes), ...picks, ...Object.values(tree.skillOverrides), ...tree.questRewards, ...Object.values(tree.jewelPassives)] as {
      statIds?: string[];
      statValues?: number[];
    }[];

    expect(all.filter(({ statIds, statValues }) => statIds?.length !== statValues?.length)).toEqual([]);
    expect(tree.nodes['7344']).toMatchObject({ stats: ['Recover 3% of maximum Life on Kill'], statIds: ['recover_%_maximum_life_on_kill'], statValues: [3] });
  });

  it("gives the options Traveller's Wisdom adds to an attribute node, which tree-core opens with it", () => {
    expect(tree.nodes['46454']?.name).toBe("Traveller's Wisdom");
    expect(tree.extraAttributeOptions).toEqual([46793, 44242, 5375].map((effect) => ({ effect, unlockNodes: [46454] })));

    const data = normalizeGggTree(tree as unknown as GggTreeJson, tree.tree);
    const attribute = Object.values(data.nodes).find((node) => node.isAttribute)!;

    expect(attributeOptions(attribute, []).map(({ name }) => name)).toEqual(['Strength', 'Dexterity', 'Intelligence']);
    expect(attributeOptions(attribute, []).map(({ statIds, statValues }) => [statIds, statValues])).toEqual([
      [['base_strength'], [5]], [['base_dexterity'], [5]], [['base_intelligence'], [5]],
    ]);
    expect(attributeOptions(attribute, [46454]).slice(3)).toMatchObject([
      { name: 'Damage', stats: ['5% increased Damage'], statIds: ['damage_+%'] },
      { name: 'Defences', stats: ['5% increased Armour, Evasion and Energy Shield'] },
      { name: 'Cost Efficiency', stats: ['5% increased Cost Efficiency'] },
    ]);
  });

  it("gives the skill a node, a variant pick and an override's node grants, by its gem", () => {
    expect(tree.nodes['26282']).toMatchObject({ name: 'Blood Barbs', grantedSkill: 'Metadata/Items/Gems/SkillGemExsanguinate' });
    expect(tree.nodes['8415']).toMatchObject({ name: 'Sanguimancy', isFreeAllocate: true, grantedSkill: 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants' });
    // Abyssal Lich's, shown in place of a Lich node.
    expect(tree.nodes['11705']?.grantedSkill).toBe('Metadata/Items/Gem/SkillGemTriggeredAbyssalApparition');

    const picks = Object.values(tree.nodes).flatMap((node) => node.variantEffects ?? []).filter((pick) => pick.grantedSkill !== undefined);

    expect(picks.length).toBeGreaterThan(0);
    expect(picks.every((pick) => tree.skillOverrides[pick.effect]?.['grantedSkill'] === pick.grantedSkill)).toBe(true);
    // Every node whose line names a skill has its gem.
    expect(Object.values(tree.nodes).filter((node) => node.stats?.some((line) => line.startsWith('Grants Skill: ')) && node.grantedSkill === undefined)).toEqual([]);
  });

  it("gives tree-core the skills of each ascendancy, an override's among them", () => {
    const skills = ascendancySkills(normalizeGggTree(tree as unknown as GggTreeJson, tree.tree));

    expect(skills).toContainEqual({ node: 8415, ascendancy: 'Blood Mage', gem: 'Metadata/Items/Gem/SkillGemAscendancyLifeRemnants' });
    // Sanguimancy costs no point, yet grants nothing till it is allocated.
    expect(buildAscendancySkills(skills, { ascendId: 'Blood Mage', allocated: [] })).toEqual([]);
    expect(buildAscendancySkills(skills, { ascendId: 'Blood Mage', allocated: [8415, 26282] })).toEqual(['Metadata/Items/Gem/SkillGemAscendancyLifeRemnants', 'Metadata/Items/Gems/SkillGemExsanguinate']);
    expect(skills.filter((skill) => skill.ascendancy === 'Abyssal Lich')).toMatchObject([{ gem: 'Metadata/Items/Gem/SkillGemTriggeredAbyssalApparition' }]);
  });

  it('adds one to a value the description marks add_one, as poe2db shows it', () => {
    // The Mhacha's Gift: owl_feather_max_bonus_to_stack 2, "up to 3 Owl Feathers" on poe2db; Path of Building, which has
    // no add_one, shows 2.
    expect(tree.nodes['4367']?.stats[0]).toMatch(/^Dodging can expend up to 3 Owl Feathers/);
  });

  it("gives the jewels' circles: eight sizes in tree coordinates, the Time-Lost bases, the default and the conquerors' art", () => {
    const { sizes, bases, art } = tree.jewelRadii;

    expect(sizes.map(({ name, radius }) => [name, radius])).toEqual([
      ['Very Small', 672], ['Small', 840], ['Medium-Small', 903], ['Medium', 966], ['Medium-Large', 1029], ['Large', 1092], ['Very Large', 1260], ['Massive', 2016],
    ]);
    expect(sizes[0]).toMatchObject({ ringInner: 546, ringOuter: 798 });
    expect(bases).toEqual(Object.fromEntries(['Str', 'Dex', 'Int', 'Diamond'].map((jewel) => [`Metadata/Items/Jewels/JewelRadius${jewel}`, 'Small'])));
    expect(Object.keys(art)).toEqual(['Default', 'Vaal', 'Karui', 'Maraketh', 'Templar', 'Eternal', 'Kalguuran', 'Abyss']);
  });

  it('gives the passives quests grant, none of them a node, each choice under its reward', () => {
    const rewards = new Map(tree.questRewards.map((reward) => [reward.skill, reward]));

    expect(rewards.size).toBe(34);
    expect([...rewards.keys()].filter((skill) => tree.nodes[skill])).toEqual([]);
    expect(rewards.get(34570)).toEqual({
      skill: 34570,
      name: 'Head of the Winter Wolf',
      stats: ['+10% to Cold Resistance'],
      statsMarkup: ['+10% to [Resistances|Cold Resistance]'],
      statIds: ['base_cold_damage_resistance_%'],
      statValues: [10],
      x: 583.585,
      y: -1512.555,
      icon: `${BONUS_ICONS}A1WolfHead`,
      unlockText: 'Unlocked in Act 1',
      description: 'Find Beira in Clearfell',
    });
    expect(rewards.get(52660)).toMatchObject({ skill: 52660, name: 'Venom Draught', stats: [], icon: `${BONUS_ICONS}A3Potion` });
    // Undying Hate's notables, none of them on the tree.
    expect(Object.keys(tree.jewelPassives)).toHaveLength(25);
    expect(tree.jewelPassives[32578]).toMatchObject({ skill: 32578, name: 'Ephemeral Contact' });
    expect(Object.values(tree.jewelPassives).filter(({ skill, name, icon, stats }) => tree.nodes[skill] || !name || !icon || stats.length === 0)).toEqual([]);
    expect(tree.questRewards.filter((reward) => reward.choiceOf === 52660).map((reward) => reward.name)).toEqual([
      'Venom Draught of Stone', 'Venom Draught of the Veil', 'Venom Draught of Clarity',
    ]);
    // A reward has lines of its own or choices that have them.
    const chosen = new Set(tree.questRewards.map((reward) => reward.choiceOf));

    expect(tree.questRewards.filter((reward) => (reward.stats.length === 0) !== chosen.has(reward.skill))).toEqual([]);
  });

  it('places every reward on the ring around the ascendancy, and no choice', () => {
    const placed = tree.questRewards.filter((reward) => reward.x !== undefined);

    expect(placed).toHaveLength(19);
    expect(placed.filter((reward) => reward.choiceOf !== undefined)).toEqual([]);
    expect(tree.questRewards.filter((reward) => reward.x === undefined && reward.choiceOf === undefined)).toEqual([]);

    for (const { x, y } of placed) {
      expect(Math.hypot(x!, y!)).toBeGreaterThan(1610);
      expect(Math.hypot(x!, y!)).toBeLessThan(1635);
    }
  });

  it("orders a reward's choices as PassiveSkillVariants does, the numbers of the game's tooltip", async () => {
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    const rows = (await source.table('PassiveSkillVariants')) as { Type: number; Variant: number }[];
    const passives = (await source.table('PassiveSkills')) as { PassiveSkillGraphId: number; VariantType: number | null }[];

    for (const reward of tree.questRewards.filter(({ choiceOf }) => choiceOf === undefined)) {
      const type = passives.find((row) => row.PassiveSkillGraphId === reward.skill)!.VariantType;
      const variants = type === null ? [] : rows.filter((row) => row.Type === type).map((row) => passives[row.Variant]!.PassiveSkillGraphId);

      expect(tree.questRewards.filter(({ choiceOf }) => choiceOf === reward.skill).map(({ skill }) => skill), reward.name).toEqual(variants);
    }
  });

  it('serializes to the golden bytes exactly (1:1)', () => {
    expect(sha(JSON.stringify(older(tree)))).toBe(sha(golden()));
  });
});

/** A flask's and a charm's values, the skills a base grants and a belt's charm slots, from small in-memory tables. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildFlasks } from '../src/buildFlasks';
import { buildGrantedSkills } from '../src/buildGrantedSkills';
import { buildItems } from '../src/buildItems';

const CSD = ['description', '\t1 fire_res', '\t1', '\t\t# "{0:+d}% to [Fire] Resistance"', 'description', '\t1 freeze_immune', '\t1', '\t\t1 "Immune to Freeze"', ''].join('\n');

/** The charms' own file: it words an immunity its own way, the common file the rest. */
const FLASK_CSD = ['description', '\t1 freeze_immune', '\t1', '\t\t1 "Grants Immunity to Freeze"', ''].join('\n');

function source(tables: Record<string, TableRow[]>, csd: string | null = CSD): GgpkSource {
  return {
    table: (name: string) => Promise.resolve(tables[name] ?? []),
    file: (path: string) =>
      Promise.resolve(csd === null ? null : new Uint8Array(Buffer.from(path.includes('utility_flask') ? FLASK_CSD : csd, 'utf16le'))),
  };
}

const FLASK_TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [{ Unmodifiable: false, Id: 'Flasks/Life1' }, { Id: 'Flasks/Mana1' }, { Id: 'Charms/Ruby' }, { Id: 'Charms/Thawing' }, { Id: 'Flasks/NoCharges' }],
  Flasks: [
    { BaseItemType: 0, Type: 1, LifePerUse: 50, ManaPerUse: 0, RecoveryTime: 30, UtilityBuff: [] },
    { BaseItemType: 1, Type: 2, LifePerUse: 0, ManaPerUse: 40, RecoveryTime: 25 },
    // A buff row past the table and one with no definition write nothing; the stat past Stats is dropped.
    { BaseItemType: 2, Type: 3, RecoveryTime: 40, UtilityBuff: [0, 9, 2] },
    { BaseItemType: 3, Type: 3, RecoveryTime: 30, UtilityBuff: [1] },
    // No values: zeros, no charges row.
    { BaseItemType: 4, Type: 1 },
    // Skipped: no base, an unknown type, no type.
    { Type: 1 },
    { BaseItemType: 0, Type: 7 },
    { BaseItemType: 0 },
    // A base past the table: no charges to find.
    { BaseItemType: 9, Type: 2, ManaPerUse: 5 },
  ],
  ComponentCharges: [
    { BaseItemTypesKey: 'Flasks/Life1', PerCharge: 10, MaxCharges: 60 },
    { BaseItemTypesKey: 'Charms/Ruby', PerCharge: 20, MaxCharges: 40 },
    { BaseItemTypesKey: 'Charms/Thawing', PerCharge: 40, MaxCharges: 40 },
    { PerCharge: 1 },
  ],
  // A stat with no value counts at 0, which writes no line.
  UtilityFlaskBuffs: [{ BuffDefinition: 0, StatValues: [25] }, { BuffDefinition: 1 }, { BuffDefinition: null }, { BuffDefinition: 2 }],
  BuffDefinitions: [{ GrantedStats: [0, 9] }, { GrantedFlags: [1, 9] }, { GrantedStats: [0] }],
  Stats: [{ Id: 'fire_res' }, { Id: 'freeze_immune' }],
};

describe('buildFlasks', () => {
  it("reads a flask's recovery, a charm's duration, the charges, and writes a charm's buff through the stat descriptions", async () => {
    const flasks = await buildFlasks(source(FLASK_TABLES));

    expect(flasks.get(0)).toEqual({ kind: 'life', recovery: 50, duration: 30, chargesUsed: 10, chargesMax: 60, buff: null });
    expect(flasks.get(1)).toEqual({ kind: 'mana', recovery: 40, duration: 25, chargesUsed: 0, chargesMax: 0, buff: null });
    expect(flasks.get(2)).toEqual({
      kind: 'charm',
      recovery: 0,
      duration: 40,
      chargesUsed: 20,
      chargesMax: 40,
      buff: { stats: [{ stat: 'fire_res', value: 25 }], lines: ['+25% to Fire Resistance'], linesMarkup: ['+25% to [Fire] Resistance'] },
    });
    // Through the charms' own file first: its wording wins over the common one.
    expect(flasks.get(3)?.buff).toEqual({ stats: [{ stat: 'freeze_immune', value: 1 }], lines: ['Grants Immunity to Freeze'], linesMarkup: ['Grants Immunity to Freeze'] });
    expect(flasks.get(4)).toEqual({ kind: 'life', recovery: 0, duration: 0, chargesUsed: 0, chargesMax: 0, buff: null });
    expect(flasks.get(9)).toEqual({ kind: 'mana', recovery: 5, duration: 0, chargesUsed: 0, chargesMax: 0, buff: null });
    expect(flasks.size).toBe(6);
  });

  it('reads a mana flask without a recovery as 0', async () => {
    const flasks = await buildFlasks(source({ ...FLASK_TABLES, Flasks: [{ BaseItemType: 1, Type: 2 }] }));

    expect(flasks.get(1)?.recovery).toBe(0);
  });

  it("keeps a buff stat given no value at 0", async () => {
    const flasks = await buildFlasks(source({ ...FLASK_TABLES, Flasks: [{ BaseItemType: 2, Type: 3, UtilityBuff: [3] }] }));

    expect(flasks.get(2)?.buff).toEqual({ stats: [{ stat: 'fire_res', value: 0 }], lines: [], linesMarkup: [] });
  });

  it('throws when a charm has a buff to write and the description file is absent', async () => {
    await expect(buildFlasks(source(FLASK_TABLES, null))).rejects.toThrow('stat descriptions not found');
  });

  it('reads no description file when no charm has a buff', async () => {
    const flasks = await buildFlasks(source({ ...FLASK_TABLES, Flasks: [FLASK_TABLES.Flasks![0]!] }, null));

    expect(flasks.get(0)?.kind).toBe('life');
  });
});

const SKILL_TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [
    { Unmodifiable: false, Id: 'Weapons/RattlingSceptre' },
    { Id: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill' },
    { Id: 'Metadata/Items/Gems/SkillGemFirebolt' },
    { Id: 'Amulets/Lament' },
    { Id: 'Shields/Crest', Implicit_Mods: [0] },
    { Id: 'Swords/Short', Implicit_Mods: [1, 7] },
  ],
  // A display mod names the skill of the bases it is an implicit of; a row without a mod or a skill names none.
  CharacterSkillDisplayMods: [
    { Mod: 0, SkillGem: 0, OffHandOnly: false },
    { Mod: 1, SkillGem: 1, OffHandOnly: true },
    { SkillGem: 0 },
    { Mod: 2 },
  ],
  ItemInherentSkills: [
    { BaseItemType: 0, SkillsGranted: [0] },
    // Two rows for one base add up; a gem with no active skill, no base or past the table is left out.
    { BaseItemType: 3, SkillsGranted: [1, 2, 3, 9] },
    { BaseItemType: 3, SkillsGranted: [4] },
    { SkillsGranted: [0] },
    { BaseItemType: 2 },
  ],
  SkillGems: [
    { BaseItemType: 1, GemEffects: [0], ItemExperienceType: 0 },
    { BaseItemType: 2, GemEffects: [1] },
    { BaseItemType: 2, GemEffects: [] },
    { GemEffects: [0] },
    { BaseItemType: 2, GemEffects: [2], ItemExperienceType: 0 },
  ],
  GemEffects: [{ GrantedEffect: 0 }, { GrantedEffect: 1 }, { GrantedEffect: null }],
  GrantedEffects: [{ ActiveSkill: 0 }, { ActiveSkill: 1 }],
  ActiveSkills: [{ DisplayedName: 'Skeletal Warrior Minion', Icon_DDSFile: 'Art/Skeleton.dds' }, { DisplayedName: 'Firebolt', Icon_DDSFile: '' }],
  ItemExperiencePerLevel: [{ ItemExperienceType: 0, ItemCurrentLevel: 1 }, { ItemExperienceType: 0, ItemCurrentLevel: 2 }, { ItemExperienceType: null }],
};

describe('buildGrantedSkills', () => {
  it('names each skill as the game names it, with its icon and the levels of its gem', async () => {
    const skills = await buildGrantedSkills(source(SKILL_TABLES));

    expect(skills.get(0)).toEqual([
      { gem: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill', name: 'Skeletal Warrior Minion', icon: 'Art/Skeleton.dds', maxLevel: 2, source: 'inherent', offHandOnly: false },
    ]);
    // A gem without levels has one; one with no active skill, no base or no row is left out.
    expect(skills.get(3)).toEqual([{ gem: 'Metadata/Items/Gems/SkillGemFirebolt', name: 'Firebolt', icon: null, maxLevel: 1, source: 'inherent', offHandOnly: false }]);
    expect(skills.has(2)).toBe(false);
  });

  it('gives a base the skill of its implicit display mod, off hand only where the table says so', async () => {
    const skills = await buildGrantedSkills(source(SKILL_TABLES));

    expect(skills.get(4)).toEqual([
      { gem: 'Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill', name: 'Skeletal Warrior Minion', icon: 'Art/Skeleton.dds', maxLevel: 2, source: 'implicit', offHandOnly: false },
    ]);
    expect(skills.get(5)).toEqual([{ gem: 'Metadata/Items/Gems/SkillGemFirebolt', name: 'Firebolt', icon: null, maxLevel: 1, source: 'implicit', offHandOnly: true }]);
  });
});

describe('buildItems: a belt', () => {
  it('gets the charm slots its data lacks, and keeps its own where it has them', async () => {
    const items = await buildItems(source({
      BaseItemTypes: [
        { Unmodifiable: false, Name: 'Heavy Belt', ItemClass: 0, ItemVisualIdentity: 0, Implicit_Mods: [0, 3] },
        { Name: 'Stalking Belt', ItemClass: 0, ItemVisualIdentity: 0, Implicit_Mods: [1, 0] },
        { Name: 'Iron Ring', ItemClass: 1, ItemVisualIdentity: 0, Implicit_Mods: [0] },
      ],
      ItemClasses: [{ Id: 'Belt', CanBeCorrupted: true, CanBeFractured: true }, { Id: 'Ring', CanBeCorrupted: true, CanBeFractured: true }],
      ItemVisualIdentity: [{ Id: 'Art' }],
      // A mod without an id names nothing; a type past the table is no charm slot type.
      Mods: [{ Id: 'BeltImplicitStun1', ModType: 0 }, { Id: 'BeltImplicitCharmSlots1', ModType: 1 }, { Id: 'BeltImplicitCharmSlots3', ModType: 1 }, { ModType: 9 }],
      ModType: [{ Name: 'StunThreshold' }, { Name: 'CharmSlots' }],
    }));

    expect(items['Heavy Belt']?.implicits).toEqual(['BeltImplicitStun1', 'BeltImplicitCharmSlots3']);
    expect(items['Stalking Belt']?.implicits).toEqual(['BeltImplicitCharmSlots1', 'BeltImplicitStun1']);
    expect(items['Iron Ring']?.implicits).toEqual(['BeltImplicitStun1']);
  });

  it('gets none where the game has no such mod', async () => {
    const items = await buildItems(source({
      BaseItemTypes: [{ Unmodifiable: false, Name: 'Heavy Belt', ItemClass: 0, ItemVisualIdentity: 0, Implicit_Mods: [0] }],
      ItemClasses: [{ Id: 'Belt', CanBeCorrupted: true, CanBeFractured: true }],
      ItemVisualIdentity: [{ Id: 'Art' }],
      Mods: [{ Id: 'BeltImplicitStun1' }],
    }));

    expect(items['Heavy Belt']?.implicits).toEqual(['BeltImplicitStun1']);
  });
});

describe("buildItems: a base's rows of one name", () => {
  const skill = (gem: string, name: string) => ({ gem: `Metadata/Items/Gems/SkillGem${gem}`, name, icon: null, maxLevel: 1, source: 'inherent', offHandOnly: false });

  it('are its variants, each a base of its own, where they are not all the same; another class is none of them', async () => {
    const items = await buildItems(source({
      BaseItemTypes: [
        { Unmodifiable: false, Id: 'Sceptres/FourSceptre6a', Name: 'Shrine Sceptre', ItemClass: 0, ItemVisualIdentity: 0, Tags: [0] },
        { Id: 'Sceptres/FourSceptre6b', Name: 'Shrine Sceptre', ItemClass: 0, ItemVisualIdentity: 1, Tags: [1] },
        // No art: not a base the game shows, so no variant.
        { Id: 'Sceptres/FourSceptre6x', Name: 'Shrine Sceptre', ItemClass: 0 },
        { Id: 'Sceptres/FourSceptreUnique1', Name: 'Shrine Sceptre', ItemClass: 0, ItemVisualIdentity: 1 },
        // Another item class: another thing of the name.
        { Id: 'Quest/ShrineSceptre', Name: 'Shrine Sceptre', ItemClass: 1, ItemVisualIdentity: 0 },
        { Id: 'Sceptres/Stoic1', Name: 'Stoic Sceptre', ItemClass: 0, ItemVisualIdentity: 0 },
        { Id: 'Sceptres/Stoic2', Name: 'Stoic Sceptre', ItemClass: 0, ItemVisualIdentity: 0 },
        // Rows of what is not gear: none.
        { Id: 'Quest/Key1', Name: 'Pinnacle Key', ItemClass: 1, ItemVisualIdentity: 0 },
        { Id: 'Quest/Key2', Name: 'Pinnacle Key', ItemClass: 1, ItemVisualIdentity: 1 },
        { Id: 'Metadata/Items/Gems/SkillGemPurityOfFire' },
        { Id: 'Metadata/Items/Gems/SkillGemPurityOfIce' },
        { Id: 'Metadata/Items/Gems/SkillGemImpurity' },
      ],
      ItemClasses: [{ Id: 'Sceptre', CanBeCorrupted: true, CanBeFractured: true }, { Id: 'QuestItem', CanBeCorrupted: false, CanBeFractured: false }],
      ItemVisualIdentity: [{ DDSFile: 'Art/Fire.dds' }, { DDSFile: 'Art/Ice.dds' }],
      Tags: [{ Id: 'fire_implicit_skill' }, { Id: 'cold_implicit_skill' }],
      ItemInherentSkills: [
        { BaseItemType: 0, SkillsGranted: [0] },
        { BaseItemType: 1, SkillsGranted: [1] },
        { BaseItemType: 3, SkillsGranted: [2] },
        { BaseItemType: 5, SkillsGranted: [0] },
        { BaseItemType: 6, SkillsGranted: [0] },
      ],
      SkillGems: [{ BaseItemType: 9, GemEffects: [0] }, { BaseItemType: 10, GemEffects: [1] }, { BaseItemType: 11, GemEffects: [2] }],
      GemEffects: [{ GrantedEffect: 0 }, { GrantedEffect: 1 }, { GrantedEffect: 2 }],
      GrantedEffects: [{ ActiveSkill: 0 }, { ActiveSkill: 1 }, { ActiveSkill: 2 }],
      ActiveSkills: [{ DisplayedName: 'Purity of Fire' }, { DisplayedName: 'Purity of Ice' }, { DisplayedName: 'Impurity' }],
    }, null));

    const shrine = items['Shrine Sceptre']!;
    const { baseVariants, ...own } = shrine;

    expect(shrine.grantedSkills).toEqual([skill('PurityOfFire', 'Purity of Fire')]);
    expect(baseVariants!.map(({ id, icon, tags, grantedSkills, uniqueOnly }) => ({ id, icon, tags, grantedSkills, uniqueOnly }))).toEqual([
      { id: 'FourSceptre6a', icon: 'Art/Fire.dds', tags: expect.arrayContaining(['fire_implicit_skill']), grantedSkills: [skill('PurityOfFire', 'Purity of Fire')], uniqueOnly: false },
      { id: 'FourSceptre6b', icon: 'Art/Ice.dds', tags: expect.arrayContaining(['cold_implicit_skill']), grantedSkills: [skill('PurityOfIce', 'Purity of Ice')], uniqueOnly: false },
      { id: 'FourSceptreUnique1', icon: 'Art/Ice.dds', tags: expect.any(Array), grantedSkills: [skill('Impurity', 'Impurity')], uniqueOnly: true },
    ]);
    // The first is the base itself.
    expect(baseVariants![0]).toEqual({ id: 'FourSceptre6a', uniqueOnly: false, ...own });
    expect(items['Stoic Sceptre']!.baseVariants).toBeNull();
    expect(items['Pinnacle Key']!.baseVariants).toBeNull();
  });
});

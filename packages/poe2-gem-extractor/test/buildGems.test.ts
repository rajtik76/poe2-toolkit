/** Self-contained unit tests: the gem build and its ported helpers are exercised against a small in-memory {@link GgpkSource}, so the suite needs no network or local GGPK extract. */

import type { GgpkSource, RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it, vi } from 'vitest';

import { buildGems, flavourLines, GEM_TOOLTIP_ART, gemName, gemStatRequirement, isPlaceholderGem, skillDisplayOrder, stripBbcode } from '../src/buildGems';
import type { GemData } from '../src/buildGems';
import { buildGemIcons } from '../src/buildIcons';
import type { GemIconSource } from '../src/buildIcons';
import { extractGems } from '../src/index';

const csd = (include: string | null, ...blocks: string[][]): string =>
  [...(include ? [`include "${include}"`] : []), ...blocks.flat()].join('\n');
const block = (stat: string, text: string): string[] => ['description', `\t1 ${stat}`, '\t1', `\t\t# "${text}"`];

const GENERAL = 'Data/StatDescriptions/stat_descriptions.csd';
const SKILL = 'Data/StatDescriptions/skill_stat_descriptions.csd';
const GEM = 'Data/StatDescriptions/gem_stat_descriptions.csd';
const FIREBALL = 'Data/StatDescriptions/specific_skill_stat_descriptions/fireball/statset_0.csd';
const FIREBALL_SET_1 = 'Data/StatDescriptions/specific_skill_stat_descriptions/fireball/statset_1.csd';
const FIREBALL_SET_2 = 'Data/StatDescriptions/specific_skill_stat_descriptions/fireball/statset_2.csd';

/** The description files: Fireball's own files fall back to the skill file, which falls back to the general one; supports read the gem file. */
const FILES: Record<string, string> = {
  // Two blocks a quality bonus shares with a stat of the skill. The first words the bonus its own way when the skill's
  // stat is 0, as GGG does ("+0.4 metres to explosion radius"); the second has no such line, so the quality line shows
  // the skill's stat (Arctic Armour's seconds), and shows nothing at a level without the bonus.
  [GENERAL.toLowerCase()]: csd(
    null,
    ['description', '\t2 general_only_stat quality_general_test', '\t3', '\t\t0 # "{1:+d} to General Quality"', '\t\t# 0 "General Only Stat +{0}"', '\t\t# # "General {0} and {1}"'],
    ['description', '\t2 stage_seconds_test quality_stage_test', '\t2', '\t\t# 0 ""', '\t\t# # "Every {0} ms, up to {1} stages"'],
  ),
  [SKILL.toLowerCase()]: csd(
    GENERAL,
    block('chain_count_test', 'Chain Count Test {0}'),
    ['description', '\t2 min_dmg_test max_dmg_test', '\t1', '\t\t# # "Deals {0} to {1} Test Damage"'],
    block('quality_stat_test', 'Quality Stat Test +{0}'),
    block('alt_quality_stat_test', 'Alt Quality Stat Test +{0}'),
    block('flag_test', 'Flag Test'),
    block('hidden_flag_test', 'Hidden Flag Shown'),
  ),
  // Fireball's own file: hides a flag the skill file describes, describes the flat stat.
  [FIREBALL.toLowerCase()]: csd(SKILL, ['no_description hidden_flag_test'], block('test_flat_stat', 'Test Flat +{0}%')),
  // The file of Fireball's hidden second set: the only one describing a stat. It includes a file the source lacks, where
  // the chain ends.
  [FIREBALL_SET_1.toLowerCase()]: csd('Data/StatDescriptions/missing.csd', block('hidden_set_only_test', 'Hidden Set Only +{0}')),
  // The file of Fireball's third stat set (GGG numbers files by set position).
  [FIREBALL_SET_2.toLowerCase()]: csd(SKILL, ['no_description hidden_flag_test'], block('explosion_radius_test', 'Explosion radius is {0}')),
  [GEM.toLowerCase()]: csd(GENERAL, block('support_stat_test', 'Support Stat +{0}%')),
};

/** The gems' item templates: a skill gem's five support sockets, a support's none. */
const TEMPLATES: Record<string, string> = {
  'Metadata/Items/Gems/ActiveSkillGem.it': 'extends "nothing"\nSockets\n{\n\tsocket_info = "2:0:100 3:5:30 4:30:5 5:50:1 6:9999:1"\n}\n',
  'Metadata/Items/Gems/SupportSkillGem.it': 'extends "nothing"\n',
};

const ADDED_FIRE_SOCKET_ART = {
  backing: 'Art/2DArt/UIImages/InGame/SkillPanel/Lineage/AddedFireBacking',
  item: 'Art/2DArt/UIImages/InGame/SkillPanel/Lineage/AddedFireItem',
};

const ICE_BOLT_HOVER_SPRITE = 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageIceBolt';

/** Minimal in-memory tables: one active gem with a hidden and an inheriting extra stat set, one support without and one with a stat set, two placeholders, IceBolt and FrostBolt for scaling edge cases, plus a gem whose name is a template. */
const TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [
    { Id: 'Metadata/Items/Gems/Fireball', Name: 'Fireball', ItemVisualIdentity: 0, InheritsFrom: 'Metadata/Items/Gems/ActiveSkillGem' },
    { Id: 'Metadata/Items/Gems/AddedFire', Name: 'Added Fire', ItemVisualIdentity: 1, InheritsFrom: 'Metadata/Items/Gems/SupportSkillGem' },
    { Id: 'Metadata/Items/Gems/Placeholder', Name: '[DNT-UNUSED] Placeholder' },
    { Id: 'Metadata/Items/Gems/IceBolt', Name: 'Ice Bolt' },
    { Id: 'Metadata/Items/Gems/FrostBolt', Name: 'Frost Bolt' },
    { Id: 'Metadata/Items/Gems/FasterCasting', Name: 'Faster Casting' },
    { Id: 'Metadata/Items/Gems/SkillGemUnknown1', Name: 'Coming Soon' },
    { Id: 'Metadata/Items/Gems/SkillGemSummonSpectre', Name: 'Spectre: {0}' },
  ],
  ActiveSkills: [
    // The game's trailing space, trimmed.
    // Its types: a row with no id and one past the table keep their places by row index.
    {
      Description: '[Fire] damage ', Icon_DDSFile: 'Art/2DArt/SkillIcons/fireball.dds', StatDescription: FIREBALL, WeaponRequirements: 0,
      ActiveSkillTypes: [0, 1, 4, 99], MinionActiveSkillTypes: [2],
    },
    // Its skill is named apart from its gem: what an item that grants it shows.
    { DisplayedName: 'Ice Bolt Projectile', Description: '[Cold] bolt', Icon_DDSFile: 'Art/2DArt/SkillIcons/icebolt.dds', StatDescription: SKILL, WeaponRequirements: 1 },
    // A requirement row with no id, and one past the table: neither is a requirement.
    { Description: '[Cold] shard', Icon_DDSFile: 'Art/2DArt/SkillIcons/frostbolt.dds', StatDescription: SKILL, WeaponRequirements: 2 },
    // The burst Fireball grants besides itself.
    { DisplayedName: 'Fireball Burst', Description: '[Fire] burst ', StatDescription: FIREBALL, WeaponRequirements: 9 },
  ],
  GrantedEffects: [
    // Fireball costs Mana and Mana per minute (paid per second); the third type has no row, the zero amount is dropped.
    { ActiveSkill: 0, StatSet: 0, AdditionalStatSets: [2, 3], CastTime: 800, CostTypes: [0, 1, 9, 0] },
    {
      ActiveSkill: null, IsSupport: true, AllowedActiveSkillTypes: [0, 1, 3], ExcludedActiveSkillTypes: [2], AddedActiveSkillTypes: [5],
      AddedMinionActiveSkillTypes: [5], SupportsGemsOnly: true, IgnoreMinionTypes: true,
    },
    { ActiveSkill: 1, StatSet: 1, CastTime: 0, CannotBeSupported: true },
    // Reuses StatSet 0 but has no GrantedEffectQualityStats row of its own.
    { ActiveSkill: 2, StatSet: 0, CastTime: 800 },
    { ActiveSkill: null, IsSupport: true, StatSet: 4 },
    // Fireball's further skills: a burst, a support it applies to itself, a skill with no description file (no stat
    // lines), one with no stat set and one whose set has no level (neither has scaling).
    { Id: 'FireballBurst', ActiveSkill: 3, StatSet: 0 },
    { Id: 'SupportFireballEcho', ActiveSkill: null, IsSupport: true, StatSet: 4 },
    { Id: 'FireballMute', ActiveSkill: null, StatSet: 1 },
    { ActiveSkill: null },
    { Id: 'FireballNoLevels', ActiveSkill: null, StatSet: 2 },
  ],
  GemEffects: [
    // Grants five further skills; the second index has no row, so the order, which counts it, is mapped past it. It
    // lists the support first: a repeated and an out-of-range index are dropped, the rest follow in order.
    { GrantedEffect: 0, GemTags: [0, 1], AdditionalGrantedEffects: [5, 99, 6, 7, 8, 9], GrantedEffectDisplayOrder: [3, 3, 9, 0] },
    { GrantedEffect: 1, SupportText: 'Supports [Fire] skills ' },
    { GrantedEffect: 2, GemTags: [] },
    { GrantedEffect: 3, GemTags: [] },
    { GrantedEffect: 4, SupportText: 'Supports spells', GemTags: [] },
  ],
  GemTags: [{ Name: 'Fire' }, { Name: '[AoESkill|AoE]' }],
  ActiveSkillType: [{ Id: 'Spell' }, { Id: 'Hit' }, { Id: 'Minion' }, { Id: 'AND' }, {}, { Id: 'Duration' }],
  CostTypes: [{ Id: 'Mana', FormatText: '{0} Mana', Divisor: 1 }, { Id: 'ManaPerMinute', FormatText: '{0} Mana per second ', Divisor: 60 }],
  // Fireball's item texture, and an empty one for Added Fire.
  ItemVisualIdentity: [{ DDSFile: 'Art/2DItems/Gems/Fireball.dds' }, { DDSFile: '' }],
  SkillGems: [
    {
      BaseItemType: 0, GemType: 0, GemColour: 1, MinLevelReq: 1, GemEffects: [0], IntelligenceRequirementPercent: 100,
      UI_Image: 'Art/2DArt/SkillIcons/fireball_hover.dds', ItemExperienceType: 0, CraftingLevel: 5, CraftingTypes: [], BaseSkillGem: null,
    },
    { BaseItemType: 1, GemType: 1, GemColour: 1, GemEffects: [1], StrengthRequirementPercent: 100 },
    { BaseItemType: 2, GemType: 0, GemEffects: [] },
    // 4.5.5+ reference form: a UIImages sprite name, no extension (Fireball above keeps the older DDS-path form).
    { BaseItemType: 3, GemType: 0, GemColour: 3, MinLevelReq: 1, GemEffects: [2], UI_Image: ICE_BOLT_HOVER_SPRITE, ItemExperienceType: 1 },
    { BaseItemType: 4, GemType: 0, GemColour: 1, MinLevelReq: 1, GemEffects: [3] },
    { BaseItemType: 5, GemType: 1, GemColour: 3, GemEffects: [4] },
    { BaseItemType: 6, GemType: 0, GemEffects: [0] },
    // A templated name; shares Fireball's effect so it gets a requirement curve and scaling too.
    { BaseItemType: 7, GemType: 0, GemColour: 3, MinLevelReq: 1, GemEffects: [0], ItemExperienceType: 0 },
    // BaseItemType doesn't resolve to a row: skipped before any join is attempted.
    { BaseItemType: 999, GemType: 0, GemEffects: [] },
  ],
  // Added Fire is a lineage support; Faster Casting (row 5) is not.
  // Added Fire is a lineage support in two families (the third index has no row); Faster Casting is in none.
  SupportGems: [
    { SkillGem: 1, Icon: 'Art/2DArt/SkillIcons/support.dds', IsLineage: true, Family: [0, 1, 99], FlavourText: 0, VisualIdentity: 0 },
    // A flavour text the table does not have.
    { SkillGem: 5, IsLineage: false, FlavourText: 9, VisualIdentity: 1 },
    // No SkillGem: skipped.
    { Icon: 'Art/2DArt/SkillIcons/orphan.dds' },
  ],
  // The second lacks its item: no art to show.
  SupportGemSocketedVisualIdentity: [
    // A doubled slash, as the game writes one.
    { BackingIcon: ADDED_FIRE_SOCKET_ART.backing.replace('Lineage/', 'Lineage//'), ItemIcon: ADDED_FIRE_SOCKET_ART.item },
    { BackingIcon: 'Art/2DArt/UIImages/InGame/SkillPanel/Lineage/HalfBacking', ItemIcon: '' },
  ],
  // Out of order, and a row with nothing in it.
  GrantedSkillSocketNumbers: [{ Level: 10, Sockets: 3 }, { Level: 1, Sockets: 2 }, {}],
  KalguuranSupportGemLimitPerLevel: [{ Level: 17, SupportCount: 2 }, { Level: 1, SupportCount: 1 }, {}],
  // A family with no name of its own takes its id; one with no id is no family.
  SupportGemFamily: [{ Id: 'FireDamage', Text: 'Fire Damage' }, { Id: 'Spells', Text: '' }, { Text: 'Nameless' }],
  // Fireball needs a mace: its classes' categories, each once. Ice Bolt needs a shield: the requirement's own text.
  ActiveSkillWeaponRequirement: [
    { Id: 'Any Mace', WieldableClasses: [0, 1, 2, 3, 4, 5], String: null },
    { Id: 'Any Shield', WieldableClasses: [3], String: 0 },
    { Id: '' },
  ],
  // The third has no item class, the fifth one past the table: both dropped.
  WieldableClasses: [{ ItemClass: 0 }, { ItemClass: 1 }, { ItemClass: null }, { ItemClass: 2 }, { ItemClass: 9 }, { ItemClass: 3 }],
  // A buckler has no category, so it is in the classes but not in the text; the last has no id but shares the
  // one-hand category, which the text names once.
  ItemClasses: [
    { Id: 'One Hand Mace', ItemClassCategory: 0 },
    { Id: 'Two Hand Mace', ItemClassCategory: 1 },
    { Id: 'Buckler', ItemClassCategory: null },
    { ItemClassCategory: 0 },
  ],
  ItemClassCategories: [{ Text: '[Mace|One Hand Mace]' }, { Text: '[Mace|Two Hand Mace]' }],
  ClientStrings: [{ Text: 'Any [Shield]' }, { Id: 'UnnamedSupportContainer', Text: 'Support' }],
  // The game's lines, with its stray spaces and a blank line.
  FlavourText: [{ Text: '  Fire remembers.\r\n\r\nAnd so do I.  ' }],
  // Gem level -> required character level, per level progression. IceBolt's
  // progression dips at level 2, which the curve never follows.
  ItemExperiencePerLevel: [
    { ItemExperienceType: 0, ItemCurrentLevel: 1, Level: 0 },
    { ItemExperienceType: 0, ItemCurrentLevel: 2, Level: 10 },
    { ItemExperienceType: 1, ItemCurrentLevel: 1, Level: 5 },
    { ItemExperienceType: 1, ItemCurrentLevel: 2, Level: 3 },
    // No progression: skipped.
    { ItemCurrentLevel: 3, Level: 1 },
  ],
  GrantedEffectsPerLevel: [
    { GrantedEffect: 0, Level: 1, ActorLevel: 1, CostAmounts: [8, 270, 5, 0], AttackTime: 0, CostMultiplier: 100, ReservationMultiplier: 100, AttackSpeedMultiplier: -20, AdditionalAttackTime: 0 },
    { GrantedEffect: 0, Level: 2, ActorLevel: 10.5, CostAmounts: [10], AttackTime: 0, Cooldown: 4000, StoredUses: 2, CostMultiplier: 120, ReservationMultiplier: 90 },
    { GrantedEffect: 2, Level: 1, ActorLevel: 1, AttackTime: 900, Reservation: 50 },
    { GrantedEffect: 2, Level: 2, ActorLevel: 5, AttackTime: 0, Cooldown: 0, Reservation: 0 },
    // No GrantedEffect: skipped by the per-level index build (map-build guard).
    { Level: 99, ActorLevel: 1 },
    // Has a GrantedEffect but no Level: skipped by the requirement-curve loop itself.
    { GrantedEffect: 2, ActorLevel: 1 },
  ],
  Stats: [
    { Id: 'test_flat_stat' },
    { Id: 'chain_count_test' },
    { Id: 'min_dmg_test' },
    { Id: 'max_dmg_test' },
    { Id: 'quality_stat_test' },
    { Id: 'unresolved_stat_test' },
    { Id: 'general_only_stat' },
    { Id: 'alt_quality_stat_test' },
    { Id: 'flag_test' },
    { Id: 'hidden_flag_test' },
    { Id: 'explosion_radius_test' },
    { Id: 'support_stat_test' },
    { Id: 'hidden_set_only_test' },
    { Id: 'quality_general_test' },
    { Id: 'stage_seconds_test' },
    { Id: 'quality_stage_test' },
  ],
  GrantedEffectLabels: [{ Id: 'Hidden', Text: 'Hidden' }, { Id: 'Explosion', Text: 'Explosion' }],
  GrantedEffectStatSets: [
    { ConstantStats: [0], ConstantStatsValues: [50], ImplicitStats: [8, 9], UseSetAttackMulti: false },
    // general_only_stat resolves only in the general file; stage_seconds_test shares its block with a quality bonus.
    { ConstantStats: [6, 14], ConstantStatsValues: [42, 3000] },
    // A hidden set: internal mechanics, never shown, but it still holds position 1.
    { Label: 0, ConstantStats: [0], ConstantStatsValues: [99] },
    // Inherits set 0's stats except the flat one it ignores.
    { Label: 1, IgnoredStats: [0] },
    { ConstantStats: [11], ConstantStatsValues: [10] },
  ],
  GrantedEffectStatSetsPerLevel: [
    { StatSet: 0, GemLevel: 1, SpellCritChance: 500, AttackCritChance: 0, BaseResolvedValues: [1, 10], AdditionalStatsValues: [2], FloatStats: [2, 3], AdditionalStats: [1], BaseMultiplier: 5000 },
    { StatSet: 0, GemLevel: 2, SpellCritChance: 500, AttackCritChance: 0, BaseResolvedValues: [3, 20], AdditionalStatsValues: [4], FloatStats: [2, 3], AdditionalStats: [1] },
    { StatSet: 3, GemLevel: 1, AdditionalStats: [10], AdditionalStatsValues: [18], BaseMultiplier: 2050 },
    { StatSet: 3, GemLevel: 2, AdditionalStats: [10], AdditionalStatsValues: [20] },
    // GemLevel1: attack time from GrantedEffectsPerLevel wins, no matching cost row -> cost null,
    // a trailing odd stat id with no description block (dropped, not fabricated).
    { StatSet: 1, GemLevel: 1, SpellCritChance: 0, AttackCritChance: 300, BaseResolvedValues: [5, 15, 7], FloatStats: [2, 3, 5] },
    // GemLevel2: AttackTime and the flat CastTime are both 0 -> castTime null; Cooldown/Reservation both 0 -> null.
    { StatSet: 1, GemLevel: 2, SpellCritChance: 0, AttackCritChance: 0 },
    // GemLevel3: no matching GrantedEffectsPerLevel row at all -> cost/castTime/cooldown/reservation all null.
    { StatSet: 1, GemLevel: 3, SpellCritChance: 0, AttackCritChance: 0 },
    // No GemLevel: skipped by the per-level scaling loop (not just the map-build guard).
    { StatSet: 1, GemLevel: null, SpellCritChance: 0 },
    { StatSet: 4, GemLevel: 1, SpellCritChance: 0, AttackCritChance: 0 },
    // No StatSet: skipped by the per-level index build (map-build guard).
    { GemLevel: 1, SpellCritChance: 0 },
  ],
  GrantedEffectQualityStats: [
    // Besides its own bonus: one only the Explosion set's file describes, one no file describes (dropped), a flag its own
    // file hides (left out, though the skill file it includes would show it) and one only the hidden set's file describes
    // (left out: that set is not on the tooltip).
    { GrantedEffect: 0, Stats: [4, 10, 5, 9, 12], StatsValuesPermille: [50, 100, 50, 50, 50], AltStats: [], AltStatValuesPermille: [] },
    // An unresolved Stats line (dropped), a fractional bonus (2.5 -> 2) and an AltStats line (left out). Applies to a set
    // IceBolt does not have, so its own set renders it.
    // ...and two bonuses one block words together, which make one line.
    { GrantedEffect: 2, Stats: [5, 4, 13, 15, 2, 3], StatsValuesPermille: [50, 125, 100, 100, 100, 150], AltStats: [7], AltStatValuesPermille: [100], ApplyToStatSets: [3] },
    // A support's quality row: supports get no quality lines.
    { GrantedEffect: 4, Stats: [4], StatsValuesPermille: [50] },
    // No GrantedEffect: skipped by the quality-stats index build (map-build guard).
    { Stats: [4], StatsValuesPermille: [50] },
  ],
};

function fakeSource(images: Record<string, RgbaImage | null> = {}): GgpkSource & GemIconSource {
  return {
    table: (name: string) => Promise.resolve(TABLES[name] ?? []),
    file: (path: string) => Promise.resolve(TEMPLATES[path] !== undefined ? new TextEncoder().encode(TEMPLATES[path]) : FILES[path] !== undefined ? new Uint8Array(Buffer.from(FILES[path], 'utf16le')) : null),
    dds: (path: string) => Promise.resolve(images[path] ?? null),
    uiSprite: (name: string) => Promise.resolve(images[name] ?? null),
  };
}

const px = (): RgbaImage => ({ width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 4]) });

describe('gemStatRequirement', () => {
  it('returns 0 for support gems and zero-percent attributes', () => {
    expect(gemStatRequirement(20, 100, true)).toBe(0);
    expect(gemStatRequirement(20, 0, false)).toBe(0);
  });

  it('floors a result under 8 to 0', () => {
    expect(gemStatRequirement(1, 100, false)).toBe(0);
  });

  it('matches PoB CalcTools at higher levels', () => {
    expect(gemStatRequirement(10, 100, false)).toBe(21);
  });
});

describe('stripBbcode', () => {
  it('keeps plain tags and the display half of piped tags', () => {
    expect(stripBbcode('[Fire] and [AoESkill|AoE]')).toBe('Fire and AoE');
  });
});

describe('flavourLines', () => {
  it("keeps the game's lines, each trimmed, and drops blank ones", () => {
    expect(flavourLines(' One. \r\n\r\nTwo.\nThree. ')).toBe('One.\nTwo.\nThree.');
  });

  it('gives null for no text', () => {
    expect(flavourLines('')).toBeNull();
    expect(flavourLines(' \r\n ')).toBeNull();
  });
});

describe('skillDisplayOrder', () => {
  it('lists the skills as they come when the gem has no order', () => {
    expect(skillDisplayOrder([], 3)).toEqual([0, 1, 2]);
  });

  it('puts the listed skills first, each once, then the rest', () => {
    expect(skillDisplayOrder([1, 0], 2)).toEqual([1, 0]);
    expect(skillDisplayOrder([2, 2, 9, -1, 0], 4)).toEqual([2, 0, 1, 3]);
  });
});

describe('isPlaceholderGem', () => {
  it('flags the names GGG gives unreleased gems', () => {
    expect(['[DNT-UNUSED] Spiral Projectiles I', '[DNT] Whip', 'Coming Soon', 'Playtest Attack', 'Removed Skill'].map(isPlaceholderGem))
      .toEqual([true, true, true, true, true]);
    expect(isPlaceholderGem('Ice Nova')).toBe(false);
  });
});

describe('gemName', () => {
  it('leaves an ordinary name as is, with no template', () => {
    expect(gemName('Ice Nova')).toEqual({ name: 'Ice Nova' });
    expect(gemName('Curse: Despair')).toEqual({ name: 'Curse: Despair' });
  });

  it('drops the slot and its separator from the name and keeps the trimmed template', () => {
    expect(gemName('Spectre: {0}')).toEqual({ name: 'Spectre', nameTemplate: 'Spectre: {0}' });
    expect(gemName('Soul Crystal: {0} ')).toEqual({ name: 'Soul Crystal', nameTemplate: 'Soul Crystal: {0}' });
    expect(gemName('{0} of {1}')).toEqual({ name: 'of', nameTemplate: '{0} of {1}' });
  });
});

describe('buildGems', () => {
  it('maps an active gem, joining the SkillGems -> ActiveSkills chain', async () => {
    const { gems } = await buildGems(fakeSource());
    const fireball = gems['Metadata/Items/Gems/Fireball'];

    expect(fireball).toMatchObject({
      itemId: 'Metadata/Items/Gems/Fireball',
      name: 'Fireball',
      kind: 'active',
      type: 'active',
      color: 'r',
      tags: ['Fire', 'AoE'],
      description: 'Fire damage',
      icon: 'Art/2DArt/SkillIcons/fireball.dds',
      hoverImage: 'Art/2DArt/SkillIcons/fireball_hover.dds',
      itemArt: 'Art/2DItems/Gems/Fireball.dds',
      req: { str: 0, dex: 0, int: 100, level: 1 },
    });
  });

  it("gives a skill its types and a support its rule, named by ActiveSkillType's ids", async () => {
    const { gems, scaling } = await buildGems(fakeSource());

    expect([gems['Metadata/Items/Gems/Fireball']?.skillTypes, gems['Metadata/Items/Gems/Fireball']?.supportRule]).toEqual([{ types: ['Spell', 'Hit', '#4', '#99'], minionTypes: ['Minion'], cannotBeSupported: false }, null]);
    expect(gems['Metadata/Items/Gems/IceBolt']?.skillTypes).toEqual({ types: [], minionTypes: [], cannotBeSupported: true });
    expect([gems['Metadata/Items/Gems/AddedFire']?.skillTypes, gems['Metadata/Items/Gems/AddedFire']?.supportRule]).toEqual([null, {
      requires: ['Spell', 'Hit', 'AND'], excludes: ['Minion'], adds: ['Duration'], addsMinion: ['Duration'], gemsOnly: true, ignoreMinionTypes: true,
    }]);
    expect(gems['Metadata/Items/Gems/FasterCasting']?.supportRule).toEqual({ requires: [], excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false });

    const [burst, echo] = scaling['Metadata/Items/Gems/Fireball']!.grantedSkills;

    expect([burst?.skillTypes, burst?.supportRule]).toEqual([{ types: [], minionTypes: [], cannotBeSupported: false }, null]);
    expect([echo?.skillTypes, echo?.supportRule?.requires]).toEqual([null, []]);
  });

  it('gives each gem the ways to get it', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.origins).toEqual(['lineage']);
    expect(gems['Metadata/Items/Gems/Fireball']?.origins).toEqual([]);
    expect(gems['Metadata/Items/Gems/Fireball']?.weaponPairs).toEqual([]);
  });

  it("names a skill gem's skill as an item that grants it names it, and no support's", async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/IceBolt']?.skillName).toBe('Ice Bolt Projectile');
    // A skill without a name, and a support.
    expect([gems['Metadata/Items/Gems/FrostBolt']?.skillName, gems['Metadata/Items/Gems/AddedFire']?.skillName]).toEqual([null, null]);
  });

  it('gives a lineage support the art it shows in a socket, and no other gem any', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.socketArt).toEqual(ADDED_FIRE_SOCKET_ART);
    expect([gems['Metadata/Items/Gems/FasterCasting']?.socketArt, gems['Metadata/Items/Gems/Fireball']?.socketArt]).toEqual([null, null]);
  });

  it("gives a skill gem the most support sockets of its item template, and none to a support or a gem without one", async () => {
    const { gems } = await buildGems(fakeSource());

    expect([gems['Metadata/Items/Gems/Fireball'], gems['Metadata/Items/Gems/AddedFire'], gems['Metadata/Items/Gems/IceBolt']].map((gem) => gem?.maxSupportSockets)).toEqual([5, 0, 0]);
  });

  it.each([['BaseItemTypes', 'InheritsFrom'], ['SupportGems', 'VisualIdentity'], ['GrantedEffectStatSets', 'UseSetAttackMulti'], ['GrantedEffectsPerLevel', 'AdditionalAttackTime']])('refuses %s decoded without %s', async (name, column) => {
    const source = fakeSource();
    const older: GgpkSource = {
      table: async (asked) => (await source.table(asked)).map((row) => (asked === name ? Object.fromEntries(Object.entries(row).filter(([key]) => key !== column)) : row)),
      file: source.file,
    };

    await expect(buildGems(older)).rejects.toThrow(`${name} was decoded without ${column}`);
  });

  it('gives the limits of Kalguuran supports by character level, lowest first', async () => {
    expect((await buildGems(fakeSource())).kalguuranSupportLimits).toEqual([{ level: 0, count: 0 }, { level: 1, count: 1 }, { level: 17, count: 2 }]);
    expect((await buildGems(fakeSource())).grantedSkillSockets).toEqual([{ level: 0, count: 0 }, { level: 1, count: 2 }, { level: 10, count: 3 }]);
  });

  it('marks a lineage support, and no other gem', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.lineage).toBe(true);
    expect(gems['Metadata/Items/Gems/FasterCasting']?.lineage).toBe(false);
    expect(gems['Metadata/Items/Gems/Fireball']?.lineage).toBe(false);
  });

  it("gives a support that weighs an attribute its support requirement, and no other gem", async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.supportRequirement).toEqual({ str: 5, dex: 0, int: 0 });
    expect(gems['Metadata/Items/Gems/FasterCasting']?.supportRequirement).toBeNull();
    expect(gems['Metadata/Items/Gems/Fireball']?.supportRequirement).toBeNull();
  });

  it('gives a gem the highest level of its progression, 1 for a support', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/Fireball']?.maxLevel).toBe(2);
    expect(gems['Metadata/Items/Gems/IceBolt']?.maxLevel).toBe(2);
    // No progression at all, and a support whatever its progression: 1.
    expect(gems['Metadata/Items/Gems/FrostBolt']?.maxLevel).toBe(1);
    expect(gems['Metadata/Items/Gems/AddedFire']?.maxLevel).toBe(1);
    expect(gems['Metadata/Items/Gems/Fireball']).not.toHaveProperty('minLevel');
  });

  it('labels a support without a label of its own as the game does, by the gem where the text is missing', async () => {
    const source = fakeSource();
    const untitled: GgpkSource = { ...source, table: async (name) => (name === 'ClientStrings' ? [] : source.table(name)) };

    expect((await buildGems(source)).scaling['Metadata/Items/Gems/FasterCasting']?.label).toBe('Support');
    expect((await buildGems(untitled)).scaling['Metadata/Items/Gems/FasterCasting']?.label).toBe('Faster Casting');
  });

  it("requires the skill's own level where the level progression says 0", async () => {
    const source = fakeSource();
    const zero = (level: number): GgpkSource => ({
      ...source,
      table: async (name) => (name === 'ItemExperiencePerLevel' ? [{ ItemExperienceType: 0, ItemCurrentLevel: 2, Level: level }] : source.table(name)),
    });

    expect((await buildGems(zero(0))).requirements['Metadata/Items/Gems/Fireball']?.levels[2]?.requiredLevel).toBe(10);
    expect((await buildGems(zero(4))).requirements['Metadata/Items/Gems/Fireball']?.levels[2]?.requiredLevel).toBe(4);
  });

  it('gives a gem of one fixed level that level as its lowest and its highest', async () => {
    const source = fakeSource();
    const fixed: GgpkSource = {
      ...source,
      table: async (name) => (name === 'ItemExperiencePerLevel' ? [{ ItemExperienceType: 0, ItemCurrentLevel: 2, Level: 10 }] : source.table(name)),
    };

    expect((await buildGems(fixed)).gems['Metadata/Items/Gems/Fireball']).toMatchObject({ minLevel: 2, maxLevel: 2 });
  });

  it('renders the stat lines and the numbers from the first level to the max level as one range, extra sets included', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/Fireball']?.range).toEqual({
      from: 1,
      to: 2,
      stats: ['Chain Count Test (2-4)', 'Deals (1-3) to (10-20) Test Damage', 'Flag Test', 'Test Flat +50%'],
      additionalStatSets: [
        {
          label: 'Explosion',
          stats: ['Chain Count Test (2-4)', 'Deals (1-3) to (10-20) Test Damage', 'Flag Test', 'Explosion radius is (18-20)'],
          // Its 20.5 added to the first set's 50.
          attackDamage: { from: 170.5, to: null },
        },
      ],
      // Paired by place in CostTypes: Mana at both ends, Mana per second at the first only; a type with no row is left out.
      costs: [
        { resource: 'Mana', from: 8, to: 10, text: '(8-10) Mana' },
        { resource: 'ManaPerMinute', from: 4.5, to: null, text: '4.5 Mana per second' },
        { resource: 'Mana', from: 0, to: null, text: '0 Mana' },
      ],
      cooldown: { from: null, to: 4 },
      storedUses: { from: null, to: 2 },
      reservation: { from: null, to: null },
      attackSpeed: { from: 80, to: null },
      attackTime: { from: null, to: null },
      addedAttackTime: { from: null, to: null },
      attackDamage: { from: 150, to: null },
      spellCritChance: { from: 5, to: 5 },
      attackCritChance: { from: 0, to: 0 },
    });
    // IceBolt's data runs to level 3, past its max level of 2: the range stops at 2.
    expect(scaling['Metadata/Items/Gems/IceBolt']?.range?.to).toBe(2);
    // A single level in reach: no range.
    expect(scaling['Metadata/Items/Gems/FrostBolt']).toBeDefined();
    expect(scaling['Metadata/Items/Gems/FrostBolt']?.range).toBeUndefined();
  });

  it('gives each level its costs by resource, divided and worded as the game does, and the multipliers', async () => {
    const { scaling } = await buildGems(fakeSource());
    const [first, second] = scaling['Metadata/Items/Gems/Fireball']!.levels;

    expect(first?.costs).toEqual([
      { resource: 'Mana', amount: 8, text: '8 Mana' },
      { resource: 'ManaPerMinute', amount: 4.5, text: '4.5 Mana per second' },
      { resource: 'Mana', amount: 0, text: '0 Mana' },
    ]);
    expect(first).toMatchObject({ cost: 8, costMultiplier: null, reservationMultiplier: null });
    expect(second?.costs).toEqual([{ resource: 'Mana', amount: 10, text: '10 Mana' }]);
    expect(second).toMatchObject({ costMultiplier: 120, reservationMultiplier: 90 });
    // No per-level row at all: no costs, no multipliers.
    expect(scaling['Metadata/Items/Gems/IceBolt']!.levels.find((level) => level.level === 3)).toMatchObject({ costs: [], costMultiplier: null });
  });

  it('gives the quality bonus as a range from 0 to 20 quality, beside its 20-quality lines', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/Fireball']?.qualityRange).toEqual(['Quality Stat Test +(0-1)', 'Explosion radius is (0-2)']);
    expect(scaling['Metadata/Items/Gems/AddedFire']?.qualityRange ?? []).toEqual([]);
  });

  it('names the tooltip art every gem is drawn with, as a copy of GEM_TOOLTIP_ART', async () => {
    const { tooltipArt } = await buildGems(fakeSource());

    expect(tooltipArt).toEqual(GEM_TOOLTIP_ART);
    expect(tooltipArt).not.toBe(GEM_TOOLTIP_ART);
  });

  it('leaves itemArt null for a gem whose base item has no texture, or no visual identity at all', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.itemArt).toBeNull();
    expect(gems['Metadata/Items/Gems/IceBolt']?.itemArt).toBeNull();
  });

  it('maps a support gem, keyed by its id, with its SupportGems icon and SupportText', async () => {
    const { gems } = await buildGems(fakeSource());
    // Keyed by the last id segment ('AddedFire'), not the display name ('Added Fire').
    const support = gems['Metadata/Items/Gems/AddedFire'];

    expect(support).toMatchObject({
      name: 'Added Fire',
      kind: 'support',
      type: 'support',
      description: 'Supports Fire skills',
      icon: 'Art/2DArt/SkillIcons/support.dds',
      hoverImage: null,
    });
  });

  it('gives a templated gem a clean name everywhere and the template on the gem', async () => {
    const { gems, requirements, scaling } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/SkillGemSummonSpectre']).toMatchObject({ name: 'Spectre', nameTemplate: 'Spectre: {0}' });
    expect(requirements['Metadata/Items/Gems/SkillGemSummonSpectre']?.name).toBe('Spectre');
    expect(scaling['Metadata/Items/Gems/SkillGemSummonSpectre']?.name).toBe('Spectre');
  });

  it('gives an ordinary gem no template', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/Fireball']).not.toHaveProperty('nameTemplate');
  });

  it('skips placeholder gems', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/Placeholder']).toBeUndefined();
    expect(gems['Metadata/Items/Gems/SkillGemUnknown1']).toBeUndefined();
  });

  it('skips a SkillGems row whose BaseItemType does not resolve', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(Object.keys(gems)).not.toContain(undefined);
    // Fireball, AddedFire, IceBolt, FrostBolt, FasterCasting, SkillGemSummonSpectre (the placeholders and the unresolved row are skipped).
    expect(Object.values(gems)).toHaveLength(6);
  });

  it('builds a per-level requirement curve from the gem level progression', async () => {
    const { requirements } = await buildGems(fakeSource());

    expect(requirements['Metadata/Items/Gems/Fireball']?.levels).toEqual({
      1: { requiredLevel: 1, str: 0, dex: 0, int: 0 },
      2: { requiredLevel: 10, str: 0, dex: 0, int: 21 },
    });
  });

  it('never lets the required level drop below the level before', async () => {
    const { requirements } = await buildGems(fakeSource());

    expect(requirements['Metadata/Items/Gems/IceBolt']?.levels[1]?.requiredLevel).toBe(5);
    expect(requirements['Metadata/Items/Gems/IceBolt']?.levels[2]?.requiredLevel).toBe(5);
  });

  it('omits a requirement curve for gems without per-level rows', async () => {
    const { requirements } = await buildGems(fakeSource());

    expect(requirements['Metadata/Items/Gems/AddedFire']).toBeUndefined();
  });
});

describe('buildGems quality lines at each level', () => {
  it("picks the game's line for the bonus alone, and fills a stat of the skill it still shows with the level's value", async () => {
    const { scaling } = await buildGems(fakeSource());
    const iceBolt = scaling['Metadata/Items/Gems/IceBolt']!;

    // GGG's own wording for the bonus is kept; the shared line shows the skill's 3000, not 0.
    expect(iceBolt.levels[0]?.qualityStats).toEqual([
      { text: 'Quality Stat Test +2', min: 0, max: 2 },
      { text: '+2 to General Quality', min: 0, max: 2 },
      { text: 'Every 3000 ms, up to 2 stages', min: 0, max: 2 },
      { text: 'Deals 2 to 3 Test Damage', min: 0, max: 3 },
    ]);
    expect(iceBolt.levels[0]?.qualityRange).toEqual([
      'Quality Stat Test +(0-2)', '+(0-2) to General Quality', 'Every 3000 ms, up to (0-2) stages', 'Deals (0-2) to (0-3) Test Damage',
    ]);
    // The skill's own lines do not change: no stage line where the level has no bonus.
    expect(iceBolt.levels[0]?.stats.map((line) => line.text)).toEqual(['General Only Stat +42', 'Deals 5 to 15 Test Damage']);
    // The gem-wide lines are those of the level the range ends at (max level 2).
    expect(iceBolt.qualityRange).toEqual(iceBolt.levels.find((level) => level.level === 2)?.qualityRange);
  });
});

describe('buildGems tier, flavour text and stored uses', () => {
  it('gives a gem its tier, null for none', async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/Fireball']?.tier).toBe(5);
    expect(gems['Metadata/Items/Gems/IceBolt']?.tier).toBeNull();
  });

  it("gives a support its flavour text, the game's lines trimmed, null for none", async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.flavourText).toBe('Fire remembers.\nAnd so do I.');
    expect(gems['Metadata/Items/Gems/FasterCasting']?.flavourText).toBeNull();
    expect(gems['Metadata/Items/Gems/Fireball']?.flavourText).toBeNull();
  });

  it('gives a level the uses of its cooldown it stores, null for none', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/Fireball']?.levels.map((level) => level.storedUses)).toEqual([null, 2]);
  });
});

describe('buildGems families and weapons', () => {
  it("gives a support its families, by id and the game's name, and a skill gem none", async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/AddedFire']?.families).toEqual([{ id: 'FireDamage', name: 'Fire Damage' }, { id: 'Spells', name: 'Spells' }]);
    expect(gems['Metadata/Items/Gems/FasterCasting']?.families).toEqual([]);
    expect(gems['Metadata/Items/Gems/Fireball']?.families).toEqual([]);
  });

  it("gives a skill its weapon requirement: the classes, and the game's text or their categories", async () => {
    const { gems } = await buildGems(fakeSource());

    expect(gems['Metadata/Items/Gems/Fireball']?.weaponRequirement).toEqual({
      id: 'Any Mace',
      itemClasses: ['One Hand Mace', 'Two Hand Mace', 'Buckler'],
      text: 'One Hand Mace, Two Hand Mace',
      textMarkup: '[Mace|One Hand Mace], [Mace|Two Hand Mace]',
    });
    expect(gems['Metadata/Items/Gems/IceBolt']?.weaponRequirement).toEqual({ id: 'Any Shield', itemClasses: ['Buckler'], text: 'Any Shield', textMarkup: 'Any [Shield]' });
    expect(gems['Metadata/Items/Gems/FrostBolt']?.weaponRequirement).toBeNull();
    expect(gems['Metadata/Items/Gems/AddedFire']?.weaponRequirement).toBeNull();
  });
});

describe('buildGems granted skills', () => {
  it('scales every further skill a gem grants, a support with no name, one with no stat set or level with no levels', async () => {
    const { scaling } = await buildGems(fakeSource());
    const [burst, echo, mute, bare, noLevels] = scaling['Metadata/Items/Gems/Fireball']!.grantedSkills;

    expect(scaling['Metadata/Items/Gems/Fireball']?.grantedSkills).toHaveLength(5);
    expect(burst).toMatchObject({ id: 'FireballBurst', name: 'Fireball Burst', description: 'Fire burst', support: false, weaponRequirement: null });
    expect(burst?.levels.map((level) => level.level)).toEqual([1, 2]);
    expect(burst?.levels[0]?.stats.map((line) => line.text)).toContain('Test Flat +50%');
    expect(echo).toMatchObject({ id: 'SupportFireballEcho', name: null, description: null, support: true });
    expect(echo?.levels[0]?.stats).toEqual([{ text: 'Support Stat +10%', min: 10, max: 10 }]);
    // No description file to render through: its levels carry no stat lines.
    expect(mute?.levels.map((level) => level.stats)).toEqual([[], [], []]);
    expect(bare).toEqual({
      id: '', name: null, label: 'Fireball', description: null, support: false, weaponRequirement: null, levels: [], qualityStats: [], qualityRange: [],
      skillTypes: { types: [], minionTypes: [], cannotBeSupported: false }, supportRule: null,
    });
    expect(noLevels?.levels).toEqual([]);
  });

  it('lists the skills in the order the game shows them', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/Fireball']?.displayOrder).toEqual([2, 0, 1, 3, 4, 5]);
    expect(scaling['Metadata/Items/Gems/IceBolt']?.grantedSkills).toEqual([]);
    expect(scaling['Metadata/Items/Gems/IceBolt']?.displayOrder).toEqual([0]);
  });
});

describe('buildGems scaling', () => {
  it("gives an attack's speed, time and damage against its weapon, null where a level has none", async () => {
    const { scaling } = await buildGems(fakeSource());
    const [level1, level2] = scaling['Metadata/Items/Gems/Fireball']!.levels;

    expect(level1).toMatchObject({ attackSpeed: 80, attackTime: null, attackDamage: 150 });
    expect(level2).toMatchObject({ attackSpeed: null, attackTime: null, attackDamage: null });
    expect(scaling['Metadata/Items/Gems/IceBolt']?.levels[0]).toMatchObject({ attackTime: 0.9, attackSpeed: null });
  });

  it('builds per-level cost, cast time, crit and translated stat lines', async () => {
    const { scaling } = await buildGems(fakeSource());
    const [level1, level2] = scaling['Metadata/Items/Gems/Fireball']!.levels;

    expect(level1).toMatchObject({
      level: 1,
      cost: 8,
      castTime: 0.8, // AttackTime is 0 (a spell) -> falls back to GrantedEffects.CastTime.
      cooldown: null,
      reservation: null,
      spellCritChance: 5,
      attackCritChance: 0,
    });
    // Included files' lines first, each file in its own order; the skill's own
    // file hides `hidden_flag_test`, which the skill file would describe.
    expect(level1?.stats).toEqual([
      { text: 'Chain Count Test 2', min: 2, max: 2 }, // AdditionalStats: this level's value.
      { text: 'Deals 1 to 10 Test Damage', min: 1, max: 10 }, // FloatStats + BaseResolvedValues, one line.
      { text: 'Flag Test', min: 1, max: 1 }, // ImplicitStats: a flag, at 1.
      { text: 'Test Flat +50%', min: 50, max: 50 }, // ConstantStats: fixed across every level.
    ]);

    expect(level2).toMatchObject({ level: 2, cost: 10, cooldown: 4 });
    expect(level2?.stats.map((line) => line.text)).toEqual([
      'Chain Count Test 4', 'Deals 3 to 20 Test Damage', 'Flag Test', 'Test Flat +50%',
    ]);
  });

  it('renders a further stat set through its own file, inheriting the first set minus what it ignores', async () => {
    const { scaling } = await buildGems(fakeSource());
    const [level1] = scaling['Metadata/Items/Gems/Fireball']!.levels;

    // The hidden set is left out; the Explosion set is the third in GGG's order, so its file is statset_2.
    expect(level1?.additionalStatSets).toEqual([
      {
        label: 'Explosion',
        stats: [
          { text: 'Chain Count Test 2', min: 2, max: 2 },
          { text: 'Deals 1 to 10 Test Damage', min: 1, max: 10 },
          { text: 'Flag Test', min: 1, max: 1 },
          { text: 'Explosion radius is 18', min: 18, max: 18 },
        ],
        attackDamage: 170.5,
      },
    ]);
  });

  it('renders a support through the gem description file and gives it no quality lines', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/FasterCasting']?.levels[0]?.stats).toEqual([{ text: 'Support Stat +10%', min: 10, max: 10 }]);
    expect(scaling['Metadata/Items/Gems/FasterCasting']?.qualityStats).toEqual([]);
  });

  it('resolves quality bonus lines at max quality (20), min pinned to 0, each through the file that describes it', async () => {
    const { scaling } = await buildGems(fakeSource());

    // The Explosion set's file describes what Fireball's own file does not; the flag that file hides and the stat only the
    // hidden set words stay out.
    expect(scaling['Metadata/Items/Gems/Fireball']?.qualityStats).toEqual([
      { text: 'Quality Stat Test +1', min: 0, max: 1 },
      { text: 'Explosion radius is 2', min: 0, max: 2 },
    ]);
  });

  it('omits scaling for a gem whose GrantedEffects row has no StatSet', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/AddedFire']).toBeUndefined();
  });

  it('prefers a nonzero per-level AttackTime over the flat CastTime (an attack skill)', async () => {
    const { scaling } = await buildGems(fakeSource());
    const level1 = scaling['Metadata/Items/Gems/IceBolt']!.levels[0];

    expect(level1).toMatchObject({ level: 1, castTime: 0.9, reservation: 50, cost: null });
  });

  it('falls back to null when neither AttackTime nor CastTime has a value', async () => {
    const { scaling } = await buildGems(fakeSource());
    const level2 = scaling['Metadata/Items/Gems/IceBolt']!.levels[1];

    expect(level2).toMatchObject({ level: 2, castTime: null, cooldown: null, reservation: null, cost: null });
  });

  it('resolves cost/castTime/cooldown/reservation to null when a gem level has no matching cost row', async () => {
    const { scaling } = await buildGems(fakeSource());
    const level3 = scaling['Metadata/Items/Gems/IceBolt']!.levels[2];

    expect(level3).toMatchObject({ level: 3, cost: null, castTime: null, cooldown: null, reservation: null });
  });

  it('skips a GrantedEffectStatSetsPerLevel row with no GemLevel', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/IceBolt']!.levels.map((l) => l.level)).toEqual([1, 2, 3]);
  });

  it('drops a FloatStats id no description file describes, and reads a constant from the general file the skill file includes', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/IceBolt']!.levels[0]!.stats).toEqual([
      { text: 'General Only Stat +42', min: 42, max: 42 },
      { text: 'Deals 5 to 15 Test Damage', min: 5, max: 15 },
    ]);
  });

  it('drops an unresolved quality line, keeps a bonus whole and leaves the alternate quality out', async () => {
    const { scaling } = await buildGems(fakeSource());

    // 125 permille at 20 quality is 2.5, kept as the whole 2 the game's stat holds.
    expect(scaling['Metadata/Items/Gems/IceBolt']?.qualityStats[0]).toEqual({ text: 'Quality Stat Test +2', min: 0, max: 2 });
  });

  it('resolves an empty qualityStats array for a gem with no GrantedEffectQualityStats row', async () => {
    const { scaling } = await buildGems(fakeSource());

    expect(scaling['Metadata/Items/Gems/FrostBolt']?.qualityStats).toEqual([]);
    expect(scaling['Metadata/Items/Gems/FrostBolt']?.levels.length).toBeGreaterThan(0); // shares StatSet 0's levels with Fireball.
  });

  it('never reads either .csd file when the source has no GrantedEffectStatSets', async () => {
    const source = fakeSource();
    const fileSpy = vi.fn(source.file);
    const noStatSets: GgpkSource = {
      table: (name) => (name === 'GrantedEffectStatSets' ? Promise.resolve([]) : source.table(name)),
      file: fileSpy,
    };

    const { scaling } = await buildGems(noStatSets);

    expect(fileSpy.mock.calls.flat().filter((path) => path.endsWith('.csd'))).toEqual([]);
    expect(scaling).toEqual({});
  });
});

describe('buildGemIcons', () => {
  it("decodes a lineage support's socket art", async () => {
    const source = fakeSource({ [ADDED_FIRE_SOCKET_ART.backing]: px(), [ADDED_FIRE_SOCKET_ART.item]: px() });
    const { icons } = await buildGemIcons(source, await buildGems(source));

    expect(Object.keys(icons)).toEqual(expect.arrayContaining([`${ADDED_FIRE_SOCKET_ART.backing}.png`, `${ADDED_FIRE_SOCKET_ART.item}.png`]));
  });

  it('decodes distinct DDS icons and DDS-path hover art to PNG paths, and reports misses', async () => {
    const source = fakeSource({
      'Art/2DArt/SkillIcons/fireball.dds': px(),
      'Art/2DArt/SkillIcons/fireball_hover.dds': px(),
    });
    const data = await buildGems(source);
    const { icons, report } = await buildGemIcons(source, data);

    expect(Object.keys(icons)).toContain('Art/2DArt/SkillIcons/fireball.png');
    expect(Object.keys(icons)).toContain('Art/2DArt/SkillIcons/fireball_hover.png');
    expect(report.packed).toBe(2);
    // The support icon, IceBolt's icon, IceBolt's hover sprite, FrostBolt's icon, Fireball's item art, Added
    // Fire's two socket sprites and the six tooltip sprites have no decoded image in this source, so they count missing.
    expect(report.missing).toBe(13);
  });

  it('decodes the tooltip art through the sprite index, keyed by the name plus .png', async () => {
    const source = fakeSource({ [GEM_TOOLTIP_ART.hoverFallback]: px(), [GEM_TOOLTIP_ART.title]: px() });
    const { icons } = await buildGemIcons(source, await buildGems(source));

    expect(Object.keys(icons).sort()).toEqual([`${GEM_TOOLTIP_ART.hoverFallback}.png`, `${GEM_TOOLTIP_ART.title}.png`].sort());
  });

  it('decodes the tooltip art even for data without tooltipArt, as from an older version', async () => {
    const source = fakeSource({ [GEM_TOOLTIP_ART.separator]: px() });
    const older: Partial<GemData> = await buildGems(source);

    delete older.tooltipArt;

    const { icons } = await buildGemIcons(source, older as Omit<GemData, 'tooltipArt'>);

    expect(Object.keys(icons)).toEqual([`${GEM_TOOLTIP_ART.separator}.png`]);
  });

  it('decodes the item art beside the icon, keyed the same way', async () => {
    const source = fakeSource({ 'Art/2DItems/Gems/Fireball.dds': px() });
    const { icons } = await buildGemIcons(source, await buildGems(source));

    expect(Object.keys(icons)).toEqual(['Art/2DItems/Gems/Fireball.png']);
  });

  it('decodes sprite-name hover art through the sprite index, keyed by the name plus .png', async () => {
    const source = fakeSource({ [ICE_BOLT_HOVER_SPRITE]: px() });
    const data = await buildGems(source);
    const { icons, report } = await buildGemIcons(source, data);

    expect(Object.keys(icons)).toEqual([`${ICE_BOLT_HOVER_SPRITE}.png`]);
    expect(report.packed).toBe(1);
  });

  it('never asks the DDS decoder for a sprite name, nor the sprite index for a DDS path', async () => {
    const source = fakeSource({
      'Art/2DArt/SkillIcons/fireball_hover.dds': px(),
      [ICE_BOLT_HOVER_SPRITE]: px(),
    });
    const dds = vi.fn(source.dds);
    const uiSprite = vi.fn(source.uiSprite);
    const data = await buildGems(source);

    await buildGemIcons({ ...source, dds, uiSprite }, data);

    expect(dds.mock.calls.flat()).not.toContain(ICE_BOLT_HOVER_SPRITE);
    expect(new Set(uiSprite.mock.calls.flat())).toEqual(new Set([...Object.values(GEM_TOOLTIP_ART), ...Object.values(ADDED_FIRE_SOCKET_ART), ICE_BOLT_HOVER_SPRITE]));
  });

  it('counts a sprite name the index cannot resolve as missing, never substituted', async () => {
    const source = fakeSource({ 'Art/2DArt/SkillIcons/fireball.dds': px() });
    const data = await buildGems(source);
    const { icons, report } = await buildGemIcons(source, data);

    expect(Object.keys(icons)).toEqual(['Art/2DArt/SkillIcons/fireball.png']);
    // fireball_hover, the support icon, both remaining gem icons, IceBolt's hover sprite, Fireball's item art, Added Fire's
    // socket art, the tooltip art.
    expect(report.missing).toBe(14);
  });
});

describe('extractGems', () => {
  it('returns data and icons in one pass', async () => {
    const source = fakeSource({ 'Art/2DArt/SkillIcons/fireball.dds': px() });
    const bundle = await extractGems({ ...source, resolveSprite: () => Promise.resolve(null) });

    expect(Object.keys(bundle.data.gems)).toContain('Metadata/Items/Gems/Fireball');
    expect(bundle.icons.report.packed).toBe(1);
  });
});

/**
 * Builds gem data from GGPK tables, joining `SkillGems` -> `GemEffects` -> `GrantedEffects` -> `ActiveSkills`.
 * Keyed by the last path segment of the base item's game id (PoB's `normalizeGemId`). Icons stay raw DDS paths
 * (decoded by {@link buildGemIcons}). Requirements and tooltip scaling follow PoB's formulas so the numbers match the game.
 */

import { gemProgressions, itemTemplateChain, templateMaxQuality, templateMaxSockets } from '@poe2-toolkit/ggpk';
import type { GgpkSource, ItemTemplateFile } from '@poe2-toolkit/ggpk';

import { createDescriptions } from './descriptions.js';
import { createGemAscendancies, createGemOrigins, createWeaponPairs } from './origins.js';
import type { GemAscendancy, GemOrigin, WeaponPair } from './origins.js';
import { requireColumns } from './requireColumns.js';
import type {
  ActiveSkillRow, ActiveSkillTypeRow, ActiveSkillWeaponRequirementRow, AscendancyRow, BaseItemTypeRow, CharacterMeleeSkillRow, CharacterSkillDisplayModRow,
  ClientStringRow, CostTypeRow,
  Expedition2RecipeRow, FlavourTextRow, GemEffectRow, GemTagRow, ItemInherentSkillRow, ModGrantedSkillRow, PassiveSkillRow,
  GrantedEffectLabelRow, GrantedEffectPerLevelRow, GrantedEffectQualityStatRow, GrantedEffectRow, GrantedEffectStatSetPerLevelRow,
  GrantedEffectStatSetRow, GrantedSkillSocketNumbersRow, ItemClassCategoryRow, ItemClassRow, ItemExperiencePerLevelRow, ItemVisualIdentityRow, KalguuranSupportGemLimitPerLevelRow, SkillGemRow,
  StatRow, SupportGemFamilyRow, SupportGemRow, SupportGemSocketedVisualIdentityRow, WieldableClassRow,
} from './rows.js';
import { createSkillScaler } from './skillScaling.js';
import type { SkillScaling } from './skillScaling.js';
import { createSkillTypes } from './skillTypeRows.js';
import type { SkillTypes, SupportRule } from './skillTypes.js';
import { supportRequirement } from './supportRequirement.js';
import type { SupportRequirement } from './supportRequirement.js';
import { markedLines, markupOf, plainText, stripBbcode } from './text.js';
import { createWeaponRequirements } from './weaponRequirement.js';
import type { WeaponRequirement } from './weaponRequirement.js';

export { stripBbcode } from './text.js';
export type { GemStatLine } from './descriptions.js';
export type {
  GemCost, GemLevelScaling, GemRangeCost, GemRangeNumber, GemRangeStatSet, GemStatRange, GemStatSet, SkillScaling,
} from './skillScaling.js';
export type { WeaponRequirement } from './weaponRequirement.js';
export type { SkillTypes, SupportRule } from './skillTypes.js';

export type GemKind = 'active' | 'support' | 'spirit';

/** What the game calls the gem (`SkillGems.GemType`, dat-schema's `GemTypes`): a `meta` gem's class is "Meta Skill Gem". */
export type GemType = 'active' | 'support' | 'meta';

export type GemColor = 'r' | 'g' | 'b' | 'w';

/** `SkillGems.GemType` by its value, held to dat-schema's `GemTypes` by a test. */
export const GEM_TYPE: Record<number, GemType> = { 0: 'active', 1: 'support', 2: 'meta' };
/** `SkillGems.GemColour` by its value, dat-schema's `Attributes`: strength, dexterity, intelligence, none. */
export const GEM_COLOR: Record<number, GemColor> = { 1: 'r', 2: 'g', 3: 'b', 4: 'w' };

export interface GemReq {
  str: number;
  dex: number;
  int: number;
  level: number;
}

export interface Gem {
  /**
   * `BaseItemTypes.Id` of the gem's item, whole: "Metadata/Items/Gem/SkillGemParry". The gem's key is its last segment; the
   * folder differs from gem to gem, so it does not follow from the key. Path of Building looks a gem up by this id.
   */
  itemId: string;
  /** The game's number of the record, `BaseItemTypes.HASH32`, for information: nothing is keyed or linked by it, the id is the identifier. */
  hash: number;
  /** Display name. For a gem whose game name is a template, the template without its slot: "Spectre", not "Spectre: {0}". */
  name: string;
  /**
   * The name of its skill as an item that grants it names it on a "Grants Skill" line, `ActiveSkills.DisplayedName` of
   * its first effect: "Skeletal Warrior Minion" for the gem "Skeletal Warrior", "Compose Requiem" for "Requiem"; most are
   * the gem's own name. Null for a support gem, and for a gem whose skill has none.
   */
  skillName: string | null;
  /**
   * `BaseItemTypes.Name` as the game holds it ("Spectre: {0}"), only on a gem whose name has a `{0}` slot. The game fills
   * the slot per gem instance (the bound monster), so the value is not in gem data.
   */
  nameTemplate?: string;
  /** {@link Gem.type} with a meta gem as `spirit`: kept as it was named first. Read `type`. */
  kind: GemKind;
  /** `active`, `support` or `meta` (Cast on Critical, Blasphemy), as the game names it. A persistent gem is told by its tags. */
  type: GemType;
  color: GemColor;
  tags: string[];
  /** `tags` with the game's keyword links (`[Spell]`), only when a tag carries one. */
  tagsMarkup?: string[];
  description: string | null;
  /** `description` with the game's keyword links (`[Hit|Hits]`), only when it carries one. */
  descriptionMarkup?: string;
  req: GemReq;
  icon: string | null;
  /**
   * Raw `SkillGems.UI_Image` of the tooltip background art, as the table holds it: a DDS path up to 4.5.4, a UIImages
   * sprite name (no extension) from 4.5.5 on. Sparse in the source: no support gem has one.
   */
  hoverImage: string | null;
  /**
   * Raw DDS path of the gem as an item (`BaseItemTypes.ItemVisualIdentity` -> `ItemVisualIdentity.DDSFile`), the texture
   * the game draws for the gem item. Set for every gem in 1.0, and the only image of a support whose `icon` is null.
   */
  itemArt: string | null;
  /** `SupportGems.IsLineage`: a lineage support, whose tooltip takes the lineage title (`GemTooltipArt.titleLineage`). */
  lineage: boolean;
  /**
   * What the gem shows socketed into a skill in the skills window, in place of its `icon`: a lineage support's own art.
   * Null for every other gem.
   */
  socketArt: GemSocketArt | null;
  /**
   * The most support gems a skill gem takes, from its item template's `Sockets { socket_info }`: 5 for a skill and a meta
   * gem, 0 for a support.
   */
  maxSupportSockets: number;
  /**
   * The most quality the gem takes, from its item template's `Quality { max_quality }`: 20 for a skill and a meta gem, 0 for a
   * support. Corruption takes it past that (gem-core's `gemLimits`).
   */
  maxQuality: number;
  /**
   * The highest level the gem reaches without `+level` bonuses: the highest `ItemExperiencePerLevel.ItemCurrentLevel` of
   * its level progression (20 for a skill gem in 1.0), and 1 for a support, whose progression the data gets wrong. The
   * per-level data runs further.
   */
  maxLevel: number;
  /** The lowest level, only where that is not 1: a gem of one fixed level (Pinnacle of Power, 20; Cast on Death, 14) has it as both. */
  minLevel?: number;
  /**
   * A support's families (`SupportGems.Family`), empty for a skill gem. Supports that share a family do not stack on one
   * skill: only one of them applies (Path of Building keeps the one socketed later, `CalcSetup.lua`'s `addBestSupport`).
   */
  families: GemFamily[];
  /** The weapons the gem's skill needs, shown in its tooltip as "Requires: ...". Null for a skill any weapon can use. */
  weaponRequirement: WeaponRequirement | null;
  /**
   * The lowest level of an uncut gem that makes the gem, 5 for Arc (`SkillGems.CraftingLevel`, which Path of Building reads
   * as `Tier`). poe2db shows it in a gem's tooltip, the game does not. Null for a gem with none. Path of Building does not show it on a lineage gem.
   */
  tier: number | null;
  /** A support's flavour text (`SupportGems.FlavourText`), shown at the foot of its tooltip: the game's lines, each trimmed, joined by `\n`. Null for a gem with none. */
  flavourText: string | null;
  /** The types of the gem's skill, which decide the supports it takes ({@link canSupport}). Null for a support gem. */
  skillTypes: SkillTypes | null;
  /** A support gem's rule over the skills it supports ({@link canSupport}). Null for a skill gem. */
  supportRule: SupportRule | null;
  /**
   * What a support takes of the character's support gem capacity, shown as "Support Requirements: +5 Int": 5 points
   * (`SUPPORT_ATTRIBUTE_POINTS`) of each attribute its `req` weighs. Null for a skill gem and for a support that weighs
   * none (a lineage support such as Seraph's Heart, the Kalguuran ones), which shows no such row. The number the game
   * prints in brackets after it is the character's: `supportBrackets`.
   */
  supportRequirement: SupportRequirement | null;
  /**
   * The ways a player gets the gem, in `GEM_ORIGINS` order: cut from an uncut gem, a dropped lineage support, granted by
   * a passive, a mod or an item base, a weapon's default attack, crafted from Remnants, made from another gem. Empty for
   * a gem the game no longer gives (Bleed I, Ballistics) or gives by a route the tables do not hold; a character may
   * still have one. A gem picker that offers what a player can get filters on it.
   */
  origins: GemOrigin[];
  /**
   * The ascendancies whose passives grant the skill, by the id tree-extractor gives them: Exsanguinate has Blood Mage
   * (`Witch2`), though an item base has it too. Empty for a gem no ascendancy grants. The passive may be one the tree does
   * not place (the Knight's squire commands): tree-core's `ascendancySkills` has those on the tree.
   */
  ascendancies: GemAscendancy[];
  /**
   * For a weapon's default attack (`origins` has `weapon`), the weapon pairs it is the attack of, as `ItemClasses.Id`:
   * main hand and off hand, `Any` for anything in that hand, `Unarmed` for an empty one. It tells same-named attacks
   * apart: Claw Stab (`Claw` + `Any`, `Unarmed` + `Claw`) from its dual wield variant (`Claw` + `Claw`). Empty for
   * every other gem.
   */
  weaponPairs: WeaponPair[];
}

/** A lineage support's art in a socket (`SupportGemSocketedVisualIdentity`): two UIImages sprite names. */
export interface GemSocketArt {
  /** Drawn first, behind the item. */
  backing: string;
  item: string;
}

/** A support gem family (`SupportGemFamily`). */
export interface GemFamily {
  /** `SupportGemFamily.Id`: "IncreasedAreaOfEffect". */
  id: string;
  /** `SupportGemFamily.Text`, the name the game shows: "Increased Area of Effect". */
  name: string;
}

/**
 * The art a gem tooltip is drawn with, as UIImages sprite names. No table points to any of it: the client draws it for
 * every gem, so these are fixed names from `art/uiimages1.txt`, the set Path of Building's gem tooltip uses.
 */
export interface GemTooltipArt {
  /** The title bar behind the gem's name. */
  title: string;
  /** The title bar of a lineage gem (`Gem.lineage`). */
  titleLineage: string;
  /** The background of a gem with no `hoverImage` of its own, which is most of them. */
  hoverFallback: string;
  /** The band behind every other stat line. */
  statLineBg: string;
  /** The line between the tooltip's sections: `ItemFrameType` `Gem`'s `Separator`, which a test holds it to. */
  separator: string;
  /** The frame around the gem's icon. */
  iconFrame: string;
}

export const GEM_TOOLTIP_ART: GemTooltipArt = {
  title: 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverTitle',
  titleLineage: 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverTitleUnique',
  hoverFallback: 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverImage/GemHoverImageEmpty',
  statLineBg: 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverModBg',
  separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorGem',
  iconFrame: 'Art/2DArt/UIImages/InGame/SkillPanel/SkillPanelSkillIconFrame',
};

export interface GemLevel {
  /**
   * From the gem's level progression (`ItemExperiencePerLevel.Level`), or where that has 0 the skill's own level
   * (`GrantedEffectsPerLevel.ActorLevel`, rounded down: Pinnacle of Power 60, most lineage supports 65); never lower than the
   * previous level, at least 1.
   */
  requiredLevel: number;
  str: number;
  dex: number;
  int: number;
}

export interface GemRequirement {
  name: string;
  levels: Record<number, GemLevel>;
}

/** A further skill a gem grants besides its main one (`GemEffects.AdditionalGrantedEffects`): Arcane Parry's Arcane Wave. */
export interface GrantedSkill extends SkillScaling {
  /** `GrantedEffects.Id`: "ArcaneParryExplosionPlayer". */
  id: string;
  /**
   * `ActiveSkills.DisplayedName` as the player reads it, null for a granted support, which has no skill of its own. The
   * game's image of a support's context reads as its word: "Accelerated Growth (Spell)".
   */
  name: string | null;
  /** `name` as the game writes it, only where it differs: "Accelerated Growth (<<support_context_spell>>)". */
  nameMarkup?: string;
  /** The skill's text with bbcode stripped, null when it has none. */
  description: string | null;
  /** `description` with the game's keyword links, only when it carries one. */
  descriptionMarkup?: string;
  /** A support the gem applies to its own skills: the game shows its stat lines with no heading. */
  support: boolean;
  /** As `Gem.weaponRequirement`, for this skill. */
  weaponRequirement: WeaponRequirement | null;
  /**
   * As `Gem.skillTypes`, for this skill; null for a granted support. A skill a support gem grants (Charged Mark's
   * triggered skill) is supported in its own right: the game lists it under the skill the support is socketed into.
   */
  skillTypes: SkillTypes | null;
  /** As `Gem.supportRule`, for a granted support; null for a skill. */
  supportRule: SupportRule | null;
}

export interface GemScaling extends SkillScaling {
  name: string;
  /** The further skills the gem grants, in `GemEffects.AdditionalGrantedEffects` order. Empty for most gems. */
  grantedSkills: GrantedSkill[];
  /**
   * The order the game lists the gem's skills in, `GemEffects.GrantedEffectDisplayOrder` resolved as Path of Building
   * does: 0 is the main skill, `k` is `grantedSkills[k - 1]`. Every skill appears once; with no order of its own the
   * gem lists them as they come (`[0, 1, ...]`).
   */
  displayOrder: number[];
}

/** How many Kalguuran supports a character may have socketed from a level on (`KalguuranSupportGemLimitPerLevel`). */
export interface KalguuranSupportLimit {
  /** The character level it holds from. */
  level: number;
  count: number;
}

/** How many support sockets a skill an item or an ascendancy grants has from a skill level on (`GrantedSkillSocketNumbers`). */
export interface GrantedSkillSockets {
  /** The skill's own level it holds from, not the character's. */
  level: number;
  count: number;
}

export interface GemData {
  /** Last segment wins on collision, matching the consumer's lookup. */
  gems: Record<string, Gem>;
  /** A gem with no per-level row is omitted (none in 1.0: a support has a single level-1 row). */
  requirements: Record<string, GemRequirement>;
  /** Omitted for a gem whose `GrantedEffects` row has no `StatSet`. */
  scaling: Record<string, GemScaling>;
  /** The art every gem tooltip is drawn with: {@link GEM_TOOLTIP_ART}. */
  tooltipArt: GemTooltipArt;
  /**
   * The character's limit of Kalguuran supports (the ones whose `origins` have `remnant`), by level, lowest first. They
   * take none of its support gem capacity.
   */
  kalguuranSupportLimits: KalguuranSupportLimit[];
  /**
   * The support sockets of a skill an item or an ascendancy grants, by the skill's level, lowest first. No Jeweller's Orb
   * adds one to it, as it does to a gem.
   */
  grantedSkillSockets: GrantedSkillSockets[];
}

/** Gems GGG names as unreleased: "[DNT ...]", "Coming Soon" slots, playtest skills, the "Removed Skill" stub. */
const PLACEHOLDER_GEM = /\[DNT|^Coming Soon$|^Playtest |^Removed Skill$/;

export function isPlaceholderGem(name: string): boolean {
  return PLACEHOLDER_GEM.test(name);
}

/** A slot the game fills per gem instance: the bound monster of "Spectre: {0}". */
const NAME_SLOT = /\{\d+\}/;
/** A slot with the separator before it, as in ": {0}". */
const NAME_SLOT_WITH_SEPARATOR = /\s*:?\s*\{\d+\}/g;

/** Splits a templated item name into a display name and the template; an ordinary name comes back as is. */
export function gemName(raw: string): Pick<Gem, 'name' | 'nameTemplate'> {
  if (!NAME_SLOT.test(raw)) {
    return { name: raw };
  }

  return { name: raw.replace(NAME_SLOT_WITH_SEPARATOR, '').trim(), nameTemplate: raw.trim() };
}

/**
 * A text as the player reads it under `key` (trimmed, null when empty), and as the game writes it under `keyMarkup`
 * when it carries a link.
 */
function marked<K extends string>(key: K, written: string): Record<K, string | null> & Partial<Record<`${K}Markup`, string>> {
  const trimmed = written.trim();
  const markup = markupOf(trimmed);

  return {
    [key]: plainText(trimmed) || null,
    ...(markup !== undefined && { [`${key}Markup`]: markup }),
  } as Record<K, string | null> & Partial<Record<`${K}Markup`, string>>;
}

/** A sprite name as the sprite index has it: the table writes one with a doubled slash (Innocence's Ambition). */
function spriteName(written: string): string {
  return written.replace(/\/{2,}/g, '/');
}

/** Last `/`-separated segment of a game id (the build's gem key). */
function lastSegment(id: string): string {
  return id.slice(id.lastIndexOf('/') + 1);
}

/** Matches PoB's `calcLib.getGemStatRequirement`: supports and zero-percent attributes require nothing, a result under 8 rounds to 0. */
export function gemStatRequirement(level: number, percent: number, isSupport: boolean): number {
  if (percent === 0 || isSupport) {
    return 0;
  }

  const req = Math.round((5 + (level - 3) * 1.7) * (percent / 100) ** 0.9) + 4;

  return req < 8 ? 0 : req;
}

/** The game's flavour text as its lines, each trimmed, blank ones dropped (Path of Building's `cleanAndSplit`); null when none is left. */
export function flavourLines(text: string): string | null {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  return lines.length ? lines.join('\n') : null;
}

/** `GrantedEffectDisplayOrder` resolved as Path of Building's `Data.lua` does: listed skills first, each once, then the rest in order. */
export function skillDisplayOrder(order: readonly number[], count: number): number[] {
  const listed = order.filter((index, i) => index >= 0 && index < count && order.indexOf(index) === i);

  return [...listed, ...Array.from({ length: count }, (_, i) => i).filter((i) => !listed.includes(i))];
}

export async function buildGems(source: GgpkSource): Promise<GemData> {
  const table = async <T>(name: string): Promise<T[]> => (await source.table(name)) as T[];
  const SkillGems = await table<SkillGemRow>('SkillGems');
  const BaseItemTypes = await table<BaseItemTypeRow>('BaseItemTypes');
  const GemEffects = await table<GemEffectRow>('GemEffects');
  const GrantedEffects = await table<GrantedEffectRow>('GrantedEffects');
  const GrantedEffectsPerLevel = await table<GrantedEffectPerLevelRow>('GrantedEffectsPerLevel');
  const ActiveSkills = await table<ActiveSkillRow>('ActiveSkills');
  const GemTags = await table<GemTagRow>('GemTags');
  const SupportGems = await table<SupportGemRow>('SupportGems');
  const SupportGemFamily = await table<SupportGemFamilyRow>('SupportGemFamily');
  const SupportGemSocketedVisualIdentity = await table<SupportGemSocketedVisualIdentityRow>('SupportGemSocketedVisualIdentity');
  const ItemExperiencePerLevel = await table<ItemExperiencePerLevelRow>('ItemExperiencePerLevel');
  const ItemVisualIdentity = await table<ItemVisualIdentityRow>('ItemVisualIdentity');
  const FlavourText = await table<FlavourTextRow>('FlavourText');
  const { skillTypes, supportRule } = createSkillTypes(await table<ActiveSkillTypeRow>('ActiveSkillType'));
  const CharacterMeleeSkills = await table<CharacterMeleeSkillRow>('CharacterMeleeSkills');
  const WieldableClasses = await table<WieldableClassRow>('WieldableClasses');
  const ItemClasses = await table<ItemClassRow>('ItemClasses');
  const weaponPairsOf = createWeaponPairs({ CharacterMeleeSkills, WieldableClasses, ItemClasses });
  const PassiveSkills = await table<PassiveSkillRow>('PassiveSkills');
  const ascendanciesOf = createGemAscendancies({ PassiveSkills, Ascendancy: await table<AscendancyRow>('Ascendancy') });
  const originsOf = createGemOrigins({
    SkillGems,
    SupportGems,
    PassiveSkills,
    ModGrantedSkills: await table<ModGrantedSkillRow>('ModGrantedSkills'),
    ItemInherentSkills: await table<ItemInherentSkillRow>('ItemInherentSkills'),
    CharacterSkillDisplayMods: await table<CharacterSkillDisplayModRow>('CharacterSkillDisplayMods'),
    CharacterMeleeSkills,
    Expedition2Recipes: await table<Expedition2RecipeRow>('Expedition2Recipes'),
  });

  const GrantedEffectStatSets = await table<GrantedEffectStatSetRow>('GrantedEffectStatSets');
  const scaleSkill = createSkillScaler({
    GrantedEffects,
    GrantedEffectsPerLevel,
    ActiveSkills,
    GrantedEffectStatSets,
    GrantedEffectStatSetsPerLevel: await table<GrantedEffectStatSetPerLevelRow>('GrantedEffectStatSetsPerLevel'),
    GrantedEffectQualityStats: await table<GrantedEffectQualityStatRow>('GrantedEffectQualityStats'),
    GrantedEffectLabels: await table<GrantedEffectLabelRow>('GrantedEffectLabels'),
    Stats: await table<StatRow>('Stats'),
    CostTypes: await table<CostTypeRow>('CostTypes'),
  }, createDescriptions(source));
  const ClientStrings = await table<ClientStringRow>('ClientStrings');
  // The game's name of a support's own part beside a skill it grants: "Support | Fragment Self" (Trickster's Shard).
  const unnamedSupport = ClientStrings.find(({ Id }) => Id === 'UnnamedSupportContainer')?.Text;
  const weaponRequirement = createWeaponRequirements({
    ActiveSkillWeaponRequirement: await table<ActiveSkillWeaponRequirementRow>('ActiveSkillWeaponRequirement'),
    WieldableClasses,
    ItemClasses,
    ItemClassCategories: await table<ItemClassCategoryRow>('ItemClassCategories'),
    ClientStrings,
  });
  const activeOf = (granted: GrantedEffectRow | undefined): ActiveSkillRow | undefined =>
    granted?.ActiveSkill != null ? ActiveSkills[granted.ActiveSkill] : undefined;

  const levelsOf = gemProgressions(ItemExperiencePerLevel);
  // Level progression -> gem level -> the character level it requires.
  const progression = new Map<number, Map<number, number>>();

  for (const row of ItemExperiencePerLevel) {
    if (row.ItemExperienceType == null || row.ItemCurrentLevel == null) {
      continue;
    }

    if (!progression.has(row.ItemExperienceType)) {
      progression.set(row.ItemExperienceType, new Map());
    }

    progression.get(row.ItemExperienceType)!.set(row.ItemCurrentLevel, row.Level ?? 0);
  }

  // GrantedEffect index -> its per-level rows. The required character level comes from ItemExperiencePerLevel.
  // ActorLevel is a float the curve does not use.
  const perLevelByGrantedEffect = new Map<number, GrantedEffectPerLevelRow[]>();

  for (const row of GrantedEffectsPerLevel) {
    if (row.GrantedEffect == null) {
      continue;
    }

    const list = perLevelByGrantedEffect.get(row.GrantedEffect) ?? [];
    list.push(row);
    perLevelByGrantedEffect.set(row.GrantedEffect, list);
  }

  // Support gems carry their own icon, lineage flag and families in SupportGems, keyed by SkillGems row index.
  const supportByGemIndex = new Map<number, SupportGemRow>();

  for (const row of SupportGems) {
    if (row.SkillGem != null) {
      supportByGemIndex.set(row.SkillGem, row);
    }
  }

  const socketArtOf = (support: SupportGemRow | undefined): GemSocketArt | null => {
    const art = support?.VisualIdentity != null ? SupportGemSocketedVisualIdentity[support.VisualIdentity] : undefined;

    return art?.BackingIcon && art.ItemIcon ? { backing: spriteName(art.BackingIcon), item: spriteName(art.ItemIcon) } : null;
  };

  // The gems share three templates: each file is read once.
  const templateFiles = new Map<string, Promise<ItemTemplateFile | null>>();

  // Without them every skill would have no support sockets, and every lineage support no socket art.
  requireColumns('BaseItemTypes', BaseItemTypes, ['InheritsFrom']);
  requireColumns('SupportGems', SupportGems, ['VisualIdentity']);
  // Without them a later stat set's own attack damage would be added to the first one's, and no attack would take added time.
  requireColumns('GrantedEffectStatSets', GrantedEffectStatSets, ['UseSetAttackMulti']);
  requireColumns('GrantedEffectsPerLevel', GrantedEffectsPerLevel, ['AdditionalAttackTime']);

  const gems: Record<string, Gem> = {};
  const requirements: Record<string, GemRequirement> = {};
  const scaling: Record<string, GemScaling> = {};

  for (const [gemIndex, gem] of SkillGems.entries()) {
    const base = gem.BaseItemType != null ? BaseItemTypes[gem.BaseItemType] : undefined;

    if (!base?.Id) {
      continue;
    }

    if (isPlaceholderGem(base.Name ?? '')) {
      continue;
    }

    const effectIndex = gem.GemEffects?.[0];
    const effect = effectIndex != null ? GemEffects[effectIndex] : undefined;
    const grantedIndex = effect?.GrantedEffect;
    const granted = grantedIndex != null ? GrantedEffects[grantedIndex] : undefined;
    const active = activeOf(granted);
    const support = supportByGemIndex.get(gemIndex);

    const type = GEM_TYPE[gem.GemType ?? -1] ?? 'active';
    const kind = type === 'meta' ? 'spirit' : type;
    const isSupport = kind === 'support';

    const tags = markedLines('tags', (effect?.GemTags ?? [])
      .map((index) => GemTags[index]?.Name ?? '')
      .filter((tag) => stripBbcode(tag) !== ''));

    // Some of the game's texts end in a space ("... additional Remnants. "), one starts with one: trimmed.
    const description = marked('description', (isSupport ? effect?.SupportText : active?.Description) ?? '');

    // Raw GGPK DDS path - no resolution-variant fixup; decoding is buildGemIcons'.
    const icon = isSupport ? support?.Icon || null : active?.Icon_DDSFile ?? null;

    // Supports stay at 1, whatever their progression says.
    const { lowest, highest: maxLevel } = (isSupport ? undefined : levelsOf.get(gem.ItemExperienceType ?? -1)) ?? { lowest: 1, highest: 1 };

    const segment = lastSegment(base.Id);
    const named = gemName(base.Name ?? '');
    const { name } = named;

    const req: GemReq = {
      str: gem.StrengthRequirementPercent ?? 0,
      dex: gem.DexterityRequirementPercent ?? 0,
      int: gem.IntelligenceRequirementPercent ?? 0,
      level: gem.MinLevelReq ?? 0,
    };

    const template = await itemTemplateChain(source, base.InheritsFrom ?? '', templateFiles);

    // Last segment wins on collision - matches the consumer's lookup behaviour.
    gems[segment] = {
      itemId: base.Id,
      // Every row of the table has its number.
      hash: base.HASH32!,
      ...named,
      skillName: isSupport ? null : active?.DisplayedName || null,
      kind,
      type,
      color: GEM_COLOR[gem.GemColour ?? -1] ?? 'w',
      ...tags,
      ...description,
      req,
      icon,
      hoverImage: gem.UI_Image || null,
      itemArt: (base.ItemVisualIdentity != null ? ItemVisualIdentity[base.ItemVisualIdentity]?.DDSFile : undefined) || null,
      lineage: Boolean(support?.IsLineage),
      socketArt: socketArtOf(support),
      maxSupportSockets: templateMaxSockets(template),
      maxQuality: templateMaxQuality(template),
      maxLevel,
      ...(lowest > 1 && { minLevel: lowest }),
      families: (support?.Family ?? []).flatMap((index) => {
        const family = SupportGemFamily[index];

        return family?.Id ? [{ id: family.Id, name: family.Text || family.Id }] : [];
      }),
      weaponRequirement: weaponRequirement(active),
      tier: gem.CraftingLevel || null,
      flavourText: flavourLines(support?.FlavourText != null ? FlavourText[support.FlavourText]?.Text ?? '' : ''),
      skillTypes: skillTypes(granted, active),
      supportRule: supportRule(granted),
      supportRequirement: supportRequirement(req, isSupport),
      origins: originsOf(gemIndex),
      ascendancies: ascendanciesOf(gemIndex),
      weaponPairs: weaponPairsOf(gemIndex),
    };

    // Character level never drops below the previous level; supports impose no attribute requirement.
    const levels: Record<number, GemLevel> = {};
    const perLevel = grantedIndex != null ? perLevelByGrantedEffect.get(grantedIndex) ?? [] : [];
    const playerLevels = gem.ItemExperienceType != null ? progression.get(gem.ItemExperienceType) : undefined;
    let previousLevel = 0;

    for (const row of [...perLevel].sort((a, b) => (a.Level ?? 0) - (b.Level ?? 0))) {
      if (row.Level == null) {
        continue;
      }

      // Undefined past the progression's last level: the one before holds.
      const own = playerLevels?.get(row.Level);

      previousLevel = Math.max(own === 0 ? Math.floor(row.ActorLevel ?? 0) : own ?? 0, previousLevel);

      const requiredLevel = Math.max(1, previousLevel);

      levels[row.Level] = {
        requiredLevel,
        str: gemStatRequirement(requiredLevel, gem.StrengthRequirementPercent ?? 0, isSupport),
        dex: gemStatRequirement(requiredLevel, gem.DexterityRequirementPercent ?? 0, isSupport),
        int: gemStatRequirement(requiredLevel, gem.IntelligenceRequirementPercent ?? 0, isSupport),
      };
    }

    if (Object.keys(levels).length > 0) {
      requirements[segment] = { name, levels };
    }

    // Independent of the requirement curve: a support with no level curve can still have flat level-1 scaling.
    const isMeta = (effect?.GemTags ?? []).some((index) => GemTags[index]?.Id === 'meta');
    const main = grantedIndex != null ? await scaleSkill(grantedIndex, { isMeta, maxLevel, fallbackLabel: (isSupport ? unnamedSupport : undefined) ?? base.Name ?? '', tier: gem.CraftingLevel || null }) : undefined;

    if (!main) {
      continue;
    }

    const additional = effect?.AdditionalGrantedEffects ?? [];
    const grantedSkills: GrantedSkill[] = [];
    // The display order counts every further skill the row lists; one with no row is left out, so the order is mapped
    // from those positions (0 the main skill) to the skills kept.
    const kept = new Map<number, number>([[0, 0]]);

    for (const [position, index] of additional.entries()) {
      const further = GrantedEffects[index];

      if (!further) {
        continue;
      }

      kept.set(position + 1, grantedSkills.length + 1);

      const furtherActive = activeOf(further);
      const skillName = furtherActive?.DisplayedName || null;
      const skillScaling = await scaleSkill(index, { isMeta, maxLevel, fallbackLabel: skillName ?? base.Name ?? '', tier: gem.CraftingLevel || null });

      grantedSkills.push({
        id: further.Id ?? '',
        name: skillName === null ? null : plainText(skillName),
        ...(skillName !== null && markupOf(skillName) !== undefined && { nameMarkup: skillName }),
        ...marked('description', furtherActive?.Description ?? ''),
        support: Boolean(further.IsSupport),
        weaponRequirement: weaponRequirement(furtherActive),
        skillTypes: skillTypes(further, furtherActive),
        supportRule: supportRule(further),
        ...(skillScaling ?? { label: plainText(skillName ?? base.Name ?? ''), levels: [], qualityStats: [], qualityRange: [] }),
      });
    }

    scaling[segment] = {
      name,
      ...main,
      grantedSkills,
      displayOrder: skillDisplayOrder(effect?.GrantedEffectDisplayOrder ?? [], 1 + additional.length)
        .flatMap((position) => (kept.has(position) ? [kept.get(position)!] : [])),
    };
  }

  const kalguuranSupportLimits = (await table<KalguuranSupportGemLimitPerLevelRow>('KalguuranSupportGemLimitPerLevel'))
    .map((row): KalguuranSupportLimit => ({ level: row.Level ?? 0, count: row.SupportCount ?? 0 }))
    .sort((a, b) => a.level - b.level);

  const grantedSkillSockets = (await table<GrantedSkillSocketNumbersRow>('GrantedSkillSocketNumbers'))
    .map((row): GrantedSkillSockets => ({ level: row.Level ?? 0, count: row.Sockets ?? 0 }))
    .sort((a, b) => a.level - b.level);

  return { gems, requirements, scaling, tooltipArt: { ...GEM_TOOLTIP_ART }, kalguuranSupportLimits, grantedSkillSockets };
}

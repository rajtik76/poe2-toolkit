/** The GGPK table rows the gem build reads, each with only the columns it uses. Internal: not exported from the package. */

export interface SkillGemRow {
  BaseItemType?: number | null;
  StrengthRequirementPercent?: number;
  DexterityRequirementPercent?: number;
  IntelligenceRequirementPercent?: number;
  GemType?: number;
  GemColour?: number;
  MinLevelReq?: number;
  GemEffects?: number[];
  ItemExperienceType?: number | null;
  UI_Image?: string;
  /** The gem's tier, 5 for Arc. dat-schema names it `CraftingLevel`; its `Tier` column is another. */
  CraftingLevel?: number;
  /** Non-empty for a gem the uncut gems cut into. */
  CraftingTypes?: number[];
  /** The gem this one is made from (Bind Spectre for "Spectre: {0}"). */
  BaseSkillGem?: number | null;
}

export interface BaseItemTypeRow { Id?: string; HASH32?: number; Name?: string; ItemVisualIdentity?: number | null; InheritsFrom?: string }
export interface ItemVisualIdentityRow { DDSFile?: string }

export interface GemEffectRow {
  GrantedEffect?: number | null;
  SupportText?: string;
  GemTags?: number[];
  /** Further skills the gem grants besides `GrantedEffect`. */
  AdditionalGrantedEffects?: number[];
  /** The order the game lists the gem's skills in: indexes into `GrantedEffect` (0) then `AdditionalGrantedEffects`. */
  GrantedEffectDisplayOrder?: number[];
}

export interface GrantedEffectRow {
  Id?: string;
  ActiveSkill?: number | null;
  CostTypes?: number[];
  IsSupport?: boolean;
  StatSet?: number | null;
  AdditionalStatSets?: number[];
  CastTime?: number;
  AllowedActiveSkillTypes?: number[];
  ExcludedActiveSkillTypes?: number[];
  AddedActiveSkillTypes?: number[];
  AddedMinionActiveSkillTypes?: number[];
  SupportsGemsOnly?: boolean;
  IgnoreMinionTypes?: boolean;
  CannotBeSupported?: boolean;
}

export interface ActiveSkillRow {
  DisplayedName?: string;
  Description?: string;
  Icon_DDSFile?: string;
  StatDescription?: string;
  WeaponRequirements?: number | null;
  ActiveSkillTypes?: number[];
  MinionActiveSkillTypes?: number[];
}

export interface ActiveSkillTypeRow { Id?: string }

export interface GemTagRow { Id?: string; Name?: string }
export interface GrantedEffectLabelRow { Id?: string; Text?: string }
export interface SupportGemRow { SkillGem?: number | null; Icon?: string; IsLineage?: boolean; Family?: number[]; FlavourText?: number | null; VisualIdentity?: number | null }
/** What a lineage support shows in a socket of the skills window: two UIImages sprite names. */
export interface SupportGemSocketedVisualIdentityRow { BackingIcon?: string; ItemIcon?: string }

/** Only the skill a passive grants: a `SkillGems` row. */
export interface PassiveSkillRow { GrantedSkill?: number | null; Ascendancy?: number | null }
export interface AscendancyRow { Id?: string; Name?: string; Disabled?: boolean }
export interface ModGrantedSkillRow { Mod?: number | null; Skill?: number | null }
export interface ItemInherentSkillRow { BaseItemType?: number | null; SkillsGranted?: number[] }
export interface CharacterSkillDisplayModRow { SkillGem?: number | null }
/** A weapon pair and the default attacks it gives: `MainHand` and `OffHand` are `WieldableClasses` rows. */
export interface CharacterMeleeSkillRow { MainHand?: number | null; OffHand?: number | null; SkillGems?: number[] }
/** A Kalguuran recipe crafted from Remnants: its reward, a `BaseItemTypes` row. */
export interface Expedition2RecipeRow { Reward?: number | null }
/** How many Kalguuran supports a character may socket from a level on. */
export interface KalguuranSupportGemLimitPerLevelRow { Level?: number; SupportCount?: number }
/** How many support sockets a skill an item or an ascendancy grants has from a skill level on. */
export interface GrantedSkillSocketNumbersRow { Level?: number; Sockets?: number }
export interface FlavourTextRow { Text?: string }
export interface SupportGemFamilyRow { Id?: string; Text?: string }

export interface GrantedEffectPerLevelRow {
  ActorLevel?: number;
  GrantedEffect?: number | null;
  Level?: number | null;
  CostAmounts?: number[];
  AttackTime?: number;
  /** Milliseconds an attack takes beyond its weapon's; the schema leaves the column unnamed, ggpk names it. */
  AdditionalAttackTime?: number;
  AttackSpeedMultiplier?: number;
  Cooldown?: number;
  /** How many uses of a cooldown the skill stores. */
  StoredUses?: number;
  Reservation?: number;
  CostMultiplier?: number;
  ReservationMultiplier?: number;
}

export interface CostTypeRow { Id?: string; FormatText?: string; Divisor?: number }

export interface GrantedEffectStatSetRow {
  Label?: number | null;
  /** Flag stats that hold for the whole set (value 1). */
  ImplicitStats?: number[];
  ConstantStats?: number[];
  ConstantStatsValues?: number[];
  /** A later set's attack damage is its own; without it, what it adds to the first set's. */
  UseSetAttackMulti?: boolean;
  /** Stats a later set drops from those it inherits from the first set. */
  IgnoredStats?: number[];
}

export interface GrantedEffectStatSetPerLevelRow {
  StatSet?: number | null;
  GemLevel?: number | null;
  SpellCritChance?: number;
  AttackCritChance?: number;
  /** An attack's damage against its weapon, in hundredths of a percent over 100%. */
  BaseMultiplier?: number;
  BaseResolvedValues?: number[];
  AdditionalStatsValues?: number[];
  FloatStats?: number[];
  AdditionalStats?: number[];
  AdditionalFlags?: number[];
}

export interface GrantedEffectQualityStatRow {
  GrantedEffect?: number | null;
  Stats?: number[];
  StatsValuesPermille?: number[];
  AltStats?: number[];
  AltStatValuesPermille?: number[];
  ApplyToStatSets?: number[];
}

export interface StatRow { Id?: string }

export interface ItemExperiencePerLevelRow { ItemExperienceType?: number | null; ItemCurrentLevel?: number; Level?: number }

export interface ActiveSkillWeaponRequirementRow { Id?: string; WieldableClasses?: number[]; String?: number | null }
export interface WieldableClassRow { ItemClass?: number | null }
export interface ItemClassRow { Id?: string; ItemClassCategory?: number | null }
export interface ItemClassCategoryRow { Text?: string }
export interface ClientStringRow { Id?: string; Text?: string }

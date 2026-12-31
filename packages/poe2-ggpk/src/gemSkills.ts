/**
 * A skill gem as an item names the skill it grants on its "Grants Skill" line: by its active skill
 * (`ActiveSkills.DisplayedName`: "Skeletal Warrior Minion"), not by its gem ("Skeletal Warrior"). Shared by the extractors
 * that read what grants a skill: a base (`ItemInherentSkills`, `CharacterSkillDisplayMods`) and a mod (`ModGrantedSkills`).
 */

import type { GgpkSource } from './source.js';

/** The skill a gem grants, as an item's tooltip names it. */
export interface GemSkill {
  /** The skill's gem, by the game's id of its item, `@poe2-toolkit/gem-extractor`'s key (`Metadata/Items/Gems/SkillGemPurityOfFire`). */
  gem: string;
  /** The name the item's tooltip shows (`ActiveSkills.DisplayedName`): "Skeletal Warrior Minion". */
  name: string;
  /** The skill's icon, a DDS path (`ActiveSkills.Icon_DDSFile`); `null` without one. */
  icon: string | null;
  /**
   * The gem's highest level ({@link gemProgressions}): an item gives it at one of its levels, which no table holds, so a
   * tooltip shows the range, "Level (1-20)", as Path of Building does.
   */
  maxLevel: number;
  /** Its lowest level, only where that is not 1: a skill of one fixed level (Pinnacle of Power, 20) has it as both. */
  minLevel?: number;
}

/** The levels a gem has of its own. */
export interface GemLevels {
  lowest: number;
  highest: number;
}

/**
 * The tables and columns {@link gemSkills} reads. An extractor that calls it lists them in its own `GGPK_COLUMNS`, so a
 * caller that decodes only those decodes these too.
 */
export const GEM_SKILL_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'ActiveSkills', columns: ['DisplayedName', 'Icon_DDSFile'] },
  { name: 'BaseItemTypes', columns: ['Id'] },
  { name: 'GemEffects', columns: ['GrantedEffect'] },
  { name: 'GrantedEffects', columns: ['ActiveSkill'] },
  { name: 'ItemExperiencePerLevel', columns: ['ItemExperienceType', 'ItemCurrentLevel'] },
  { name: 'SkillGems', columns: ['BaseItemType', 'GemEffects', 'ItemExperienceType'] },
];

interface SkillGemRow { BaseItemType?: number | null; GemEffects?: number[]; ItemExperienceType?: number | null }
interface GemEffectRow { GrantedEffect?: number | null }
interface GrantedEffectRow { ActiveSkill?: number | null }
interface ActiveSkillRow { DisplayedName?: string; Icon_DDSFile?: string }
interface ItemExperiencePerLevelRow { ItemExperienceType?: number | null; ItemCurrentLevel?: number | null }
interface BaseItemTypeRow { Id?: string }

/**
 * The levels of each gem progression (`SkillGems.ItemExperienceType`), from its `ItemExperiencePerLevel` rows' own
 * `ItemCurrentLevel`, not from their count: `FixedLevel20` has one row, of level 20.
 *
 * @throws when the rows were decoded without `ItemCurrentLevel`.
 */
export function gemProgressions(rows: readonly { ItemExperienceType?: number | null; ItemCurrentLevel?: number | null }[]): Map<number, GemLevels> {
  const progressions = new Map<number, GemLevels>();

  for (const { ItemExperienceType: type, ItemCurrentLevel: level } of rows) {
    if (type == null) {
      continue;
    }

    if (level == null) {
      throw new Error('ItemExperiencePerLevel was decoded without ItemCurrentLevel: decode the tables again');
    }

    const known = progressions.get(type) ?? { lowest: level, highest: level };

    progressions.set(type, { lowest: Math.min(known.lowest, level), highest: Math.max(known.highest, level) });
  }

  return progressions;
}

/** The slots the game fills for each gem, with the separator before them: the bound monster of "Spectre: {0}". */
const NAME_SLOTS = /\s*:?\s*\{\d+\}/g;

/** A gem's name without the slots the game fills for each gem: "Spectre" of "Spectre: {0}". */
export const gemNameWithoutSlots = (name: string): string => name.replace(NAME_SLOTS, '').trim();

/**
 * The skill of a `SkillGems` row, by its index: its gem's first effect, as the game's tooltip names it. `null` for a row
 * without a gem item or an active skill with a name: nothing an item could show.
 */
export async function gemSkills(source: GgpkSource): Promise<(gemRow: number) => GemSkill | null> {
  const SkillGems = (await source.table('SkillGems')) as SkillGemRow[];
  const GemEffects = (await source.table('GemEffects')) as GemEffectRow[];
  const GrantedEffects = (await source.table('GrantedEffects')) as GrantedEffectRow[];
  const ActiveSkills = (await source.table('ActiveSkills')) as ActiveSkillRow[];
  const ItemExperiencePerLevel = (await source.table('ItemExperiencePerLevel')) as ItemExperiencePerLevelRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];

  const progressions = gemProgressions(ItemExperiencePerLevel);

  return (gemRow) => {
    const gem = SkillGems[gemRow];
    const id = gem?.BaseItemType != null ? BaseItemTypes[gem.BaseItemType]?.Id : undefined;
    // The gem's first effect is the skill it grants, as the game's tooltip names it.
    const effect = gem?.GemEffects?.[0] != null ? GemEffects[gem.GemEffects[0]] : undefined;
    const granted = effect?.GrantedEffect != null ? GrantedEffects[effect.GrantedEffect] : undefined;
    const active = granted?.ActiveSkill != null ? ActiveSkills[granted.ActiveSkill] : undefined;

    if (!id || !active?.DisplayedName) {
      return null;
    }

    const levels = progressions.get(gem!.ItemExperienceType ?? -1) ?? { lowest: 1, highest: 1 };

    return {
      gem: id,
      name: active.DisplayedName,
      icon: active.Icon_DDSFile || null,
      maxLevel: levels.highest,
      ...(levels.lowest > 1 && { minLevel: levels.lowest }),
    };
  };
}

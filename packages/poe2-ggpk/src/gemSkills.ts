/**
 * A skill gem as an item names the skill it grants on its "Grants Skill" line: by its active skill
 * (`ActiveSkills.DisplayedName`: "Skeletal Warrior Minion"), not by its gem ("Skeletal Warrior"). Shared by the extractors
 * that read what grants a skill: a base (`ItemInherentSkills`, `CharacterSkillDisplayMods`) and a mod (`ModGrantedSkills`).
 */

import type { GgpkSource } from './source.js';

/** The skill a gem grants, as an item's tooltip names it. */
export interface GemSkill {
  /** The skill's gem, by the key `@poe2-toolkit/gem-extractor` files it under (`SkillGemSkeletalWarriorWeaponSkill`). */
  gem: string;
  /** The name the item's tooltip shows (`ActiveSkills.DisplayedName`): "Skeletal Warrior Minion". */
  name: string;
  /** The skill's icon, a DDS path (`ActiveSkills.Icon_DDSFile`); `null` without one. */
  icon: string | null;
  /**
   * The gem's levels (its `ItemExperiencePerLevel` rows): an item gives it at one of them, which no table holds, so a
   * tooltip shows the range, "Level (1-20)", as Path of Building does.
   */
  maxLevel: number;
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
  { name: 'ItemExperiencePerLevel', columns: ['ItemExperienceType'] },
  { name: 'SkillGems', columns: ['BaseItemType', 'GemEffects', 'ItemExperienceType'] },
];

interface SkillGemRow { BaseItemType?: number | null; GemEffects?: number[]; ItemExperienceType?: number | null }
interface GemEffectRow { GrantedEffect?: number | null }
interface GrantedEffectRow { ActiveSkill?: number | null }
interface ActiveSkillRow { DisplayedName?: string; Icon_DDSFile?: string }
interface ItemExperiencePerLevelRow { ItemExperienceType?: number | null }
interface BaseItemTypeRow { Id?: string }

/** The last `/` segment of a game id: the key gem-extractor files a gem under. */
function lastSegment(id: string): string {
  return id.slice(id.lastIndexOf('/') + 1);
}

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

  const levels = new Map<number, number>();

  for (const row of ItemExperiencePerLevel) {
    if (row.ItemExperienceType != null) {
      levels.set(row.ItemExperienceType, (levels.get(row.ItemExperienceType) ?? 0) + 1);
    }
  }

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

    return {
      gem: lastSegment(id),
      name: active.DisplayedName,
      icon: active.Icon_DDSFile || null,
      maxLevel: Math.max(1, levels.get(gem!.ItemExperienceType ?? -1) ?? 0),
    };
  };
}

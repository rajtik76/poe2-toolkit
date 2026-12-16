/**
 * The skills a base grants, which its tooltip names on a "Grants Skill" line: a sceptre's minion, a staff's or a wand's
 * spell, from `ItemInherentSkills`; a shield's Raise Shield, a buckler's or a sword's Parry, a spear's Spear Throw, a trap's
 * Shrapnel Trap, from the implicit display mod `CharacterSkillDisplayMods` links to its skill. A skill is named as the game names it there, by its active skill
 * (`ActiveSkills.DisplayedName`: "Skeletal Warrior Minion"), not by its gem ("Skeletal Warrior").
 */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

/** A skill a base grants. */
export interface ItemGrantedSkill {
  /** The skill's gem, by the key `@poe2-toolkit/gem-extractor` files it under (`SkillGemSkeletalWarriorWeaponSkill`). */
  gem: string;
  /** The name the item's tooltip shows (`ActiveSkills.DisplayedName`): "Skeletal Warrior Minion". */
  name: string;
  /** The skill's icon, a DDS path (`ActiveSkills.Icon_DDSFile`); `null` without one. */
  icon: string | null;
  /**
   * The gem's levels (its `ItemExperiencePerLevel` rows): the item gives it at one of them, which no table holds, so a
   * tooltip of the base shows the range, "Level (1-20)", as Path of Building does.
   */
  maxLevel: number;
  /**
   * Where the base gets it: `inherent` from `ItemInherentSkills`, at a level of the item's; `implicit` from an implicit
   * display mod (`CharacterSkillDisplayMods`), which the game names without a level ("Grants Skill: Raise Shield").
   */
  source: 'inherent' | 'implicit';
  /** Granted only while the item is in the off hand (`CharacterSkillDisplayMods.OffHandOnly`): a one hand sword's Parry. */
  offHandOnly: boolean;
}

interface ItemInherentSkillRow { BaseItemType?: number | null; SkillsGranted?: number[] }
interface SkillGemRow { BaseItemType?: number | null; GemEffects?: number[]; ItemExperienceType?: number | null }
interface GemEffectRow { GrantedEffect?: number | null }
interface GrantedEffectRow { ActiveSkill?: number | null }
interface ActiveSkillRow { DisplayedName?: string; Icon_DDSFile?: string }
interface ItemExperiencePerLevelRow { ItemExperienceType?: number | null }
interface CharacterSkillDisplayModRow { Mod?: number | null; SkillGem?: number | null; OffHandOnly?: boolean }
interface BaseItemTypeRow { Id?: string; Implicit_Mods?: number[] }

/** The last `/` segment of a game id: the key gem-extractor files a gem under. */
function lastSegment(id: string): string {
  return id.slice(id.lastIndexOf('/') + 1);
}

/** The skills each base grants, by its `BaseItemTypes` row index, in the order the table lists them. */
export async function buildGrantedSkills(source: GgpkSource): Promise<Map<number, ItemGrantedSkill[]>> {
  const ItemInherentSkills = (await source.table('ItemInherentSkills')) as ItemInherentSkillRow[];
  const SkillGems = (await source.table('SkillGems')) as SkillGemRow[];
  const GemEffects = (await source.table('GemEffects')) as GemEffectRow[];
  const GrantedEffects = (await source.table('GrantedEffects')) as GrantedEffectRow[];
  const ActiveSkills = (await source.table('ActiveSkills')) as ActiveSkillRow[];
  const ItemExperiencePerLevel = (await source.table('ItemExperiencePerLevel')) as ItemExperiencePerLevelRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const CharacterSkillDisplayMods = (await source.table('CharacterSkillDisplayMods')) as CharacterSkillDisplayModRow[];

  const levels = new Map<number, number>();

  for (const row of ItemExperiencePerLevel) {
    if (row.ItemExperienceType != null) {
      levels.set(row.ItemExperienceType, (levels.get(row.ItemExperienceType) ?? 0) + 1);
    }
  }

  const skillOf = (gemRow: number, source: ItemGrantedSkill['source'], offHandOnly = false): ItemGrantedSkill[] => {
    const gem = SkillGems[gemRow];
    const id = gem?.BaseItemType != null ? BaseItemTypes[gem.BaseItemType]?.Id : undefined;
    // The gem's first effect is the skill it grants, as the game's tooltip names it.
    const effect = gem?.GemEffects?.[0] != null ? GemEffects[gem.GemEffects[0]] : undefined;
    const granted = effect?.GrantedEffect != null ? GrantedEffects[effect.GrantedEffect] : undefined;
    const active = granted?.ActiveSkill != null ? ActiveSkills[granted.ActiveSkill] : undefined;

    if (!id || !active?.DisplayedName) {
      return [];
    }

    return [{
      gem: lastSegment(id),
      name: active.DisplayedName,
      icon: active.Icon_DDSFile || null,
      maxLevel: Math.max(1, levels.get(gem!.ItemExperienceType ?? -1) ?? 0),
      source,
      offHandOnly,
    }];
  };

  const skills = new Map<number, ItemGrantedSkill[]>();
  const add = (base: number, granted: ItemGrantedSkill[]): void => {
    if (granted.length > 0) {
      skills.set(base, [...(skills.get(base) ?? []), ...granted]);
    }
  };

  for (const row of ItemInherentSkills) {
    if (row.BaseItemType != null) {
      add(row.BaseItemType, (row.SkillsGranted ?? []).flatMap((gem) => skillOf(gem, 'inherent')));
    }
  }

  const displayed = new Map<number, CharacterSkillDisplayModRow[]>();

  for (const row of CharacterSkillDisplayMods) {
    if (row.Mod != null && row.SkillGem != null) {
      displayed.set(row.Mod, [...(displayed.get(row.Mod) ?? []), row]);
    }
  }

  BaseItemTypes.forEach((base, index) => {
    const rows = (base.Implicit_Mods ?? []).flatMap((mod) => displayed.get(mod) ?? []);

    add(index, rows.flatMap((row) => skillOf(row.SkillGem!, 'implicit', row.OffHandOnly === true)));
  });

  return skills;
}

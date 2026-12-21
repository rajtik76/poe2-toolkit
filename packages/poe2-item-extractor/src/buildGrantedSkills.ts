/**
 * The skills a base grants, which its tooltip names on a "Grants Skill" line: a sceptre's minion, a staff's or a wand's
 * spell, from `ItemInherentSkills`; a shield's Raise Shield, a buckler's or a sword's Parry, a spear's Spear Throw, a trap's
 * Shrapnel Trap, from the implicit display mod `CharacterSkillDisplayMods` links to its skill. A skill is named as the game names it there, by its active skill
 * (`ActiveSkills.DisplayedName`: "Skeletal Warrior Minion"), not by its gem ("Skeletal Warrior").
 */

import { gemSkills } from '@poe2-toolkit/ggpk';
import type { GemSkill, GgpkSource } from '@poe2-toolkit/ggpk';

/** A skill a base grants: its gem, its name, icon and levels (ggpk's `GemSkill`), and where the base gets it. */
export interface ItemGrantedSkill extends GemSkill {
  /**
   * Where the base gets it: `inherent` from `ItemInherentSkills`, at a level of the item's; `implicit` from an implicit
   * display mod (`CharacterSkillDisplayMods`), which the game names without a level ("Grants Skill: Raise Shield").
   */
  source: 'inherent' | 'implicit';
  /** Granted only while the item is in the off hand (`CharacterSkillDisplayMods.OffHandOnly`): a one hand sword's Parry. */
  offHandOnly: boolean;
}

interface ItemInherentSkillRow { BaseItemType?: number | null; SkillsGranted?: number[] }
interface CharacterSkillDisplayModRow { Mod?: number | null; SkillGem?: number | null; OffHandOnly?: boolean }
interface BaseItemTypeRow { Implicit_Mods?: number[] }

/** The skills each base grants, by its `BaseItemTypes` row index, in the order the table lists them. */
export async function buildGrantedSkills(source: GgpkSource): Promise<Map<number, ItemGrantedSkill[]>> {
  const ItemInherentSkills = (await source.table('ItemInherentSkills')) as ItemInherentSkillRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const CharacterSkillDisplayMods = (await source.table('CharacterSkillDisplayMods')) as CharacterSkillDisplayModRow[];
  const gemSkill = await gemSkills(source);

  const skillOf = (gemRow: number, source: ItemGrantedSkill['source'], offHandOnly = false): ItemGrantedSkill[] => {
    const skill = gemSkill(gemRow);

    return skill === null ? [] : [{ ...skill, source, offHandOnly }];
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

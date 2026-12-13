/**
 * The weapons a skill can be used with (`ActiveSkills.WeaponRequirements`), as Path of Building exports a gem's
 * `weaponRequirements` (`Export/Scripts/skills.lua`), but from the data alone: Path of Building keeps the weapon classes
 * it knows in a map of its own and drops the rest; here every class the requirement lists is kept.
 */

import type {
  ActiveSkillRow, ActiveSkillWeaponRequirementRow, ClientStringRow, ItemClassCategoryRow, ItemClassRow, WieldableClassRow,
} from './rows.js';
import { stripBbcode } from './text.js';

export interface WeaponRequirement {
  /** `ActiveSkillWeaponRequirement.Id`: "One Hand Mace", "Any Melee Weapon". */
  id: string;
  /** The item classes the skill works with (`ItemClasses.Id`), in the game's order: `["One Hand Mace", "Two Hand Mace"]`. */
  itemClasses: string[];
  /**
   * What the game shows after "Requires:". The requirement's own text where it has one ("Any Melee Martial Weapon"),
   * otherwise its classes' category names, each once: "One Hand Mace, Two Hand Mace". A class with no category is left out.
   */
  text: string;
}

export interface WeaponTables {
  ActiveSkillWeaponRequirement: ActiveSkillWeaponRequirementRow[];
  WieldableClasses: WieldableClassRow[];
  ItemClasses: ItemClassRow[];
  ItemClassCategories: ItemClassCategoryRow[];
  ClientStrings: ClientStringRow[];
}

export function createWeaponRequirements(tables: WeaponTables): (active: ActiveSkillRow | undefined) => WeaponRequirement | null {
  return (active) => {
    const requirement = active?.WeaponRequirements != null ? tables.ActiveSkillWeaponRequirement[active.WeaponRequirements] : undefined;

    if (!requirement?.Id) {
      return null;
    }

    const classes = (requirement.WieldableClasses ?? [])
      .map((index) => tables.WieldableClasses[index]?.ItemClass)
      .flatMap((index) => (index != null && tables.ItemClasses[index] ? [tables.ItemClasses[index]] : []));
    const own = requirement.String != null ? tables.ClientStrings[requirement.String]?.Text : undefined;
    const categories = classes
      .map((itemClass) => stripBbcode(itemClass.ItemClassCategory != null ? tables.ItemClassCategories[itemClass.ItemClassCategory]?.Text ?? '' : ''))
      .filter(Boolean);

    return {
      id: requirement.Id,
      itemClasses: classes.map((itemClass) => itemClass.Id ?? '').filter(Boolean),
      text: own ? stripBbcode(own) : [...new Set(categories)].join(', '),
    };
  };
}

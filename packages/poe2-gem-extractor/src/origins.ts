/**
 * The ways a player gets a gem, read from the tables that lead to it. No single column says a gem can be obtained:
 * Path of Building keeps a hand-made list, which also holds gems the game retired (it keeps old builds loading). Each
 * route here is one table; a gem none of them reaches is one the game no longer gives (Bleed I, Ballistics), though a
 * character may still hold one from before. Checked against the uncut support gem's list in the game: a support with
 * `SkillGems.CraftingTypes` is in it, one without is not.
 */

import { requireColumns } from './requireColumns.js';
import type {
  AscendancyRow, CharacterMeleeSkillRow, CharacterSkillDisplayModRow, Expedition2RecipeRow, ItemClassRow, ItemInherentSkillRow, ModGrantedSkillRow, PassiveSkillRow, SkillGemRow,
  SupportGemRow, WieldableClassRow,
} from './rows.js';

/**
 * A way to get a gem:
 * - `uncut`: cut from an uncut gem (`SkillGems.CraftingTypes`);
 * - `lineage`: a lineage support, which drops (`SupportGems.IsLineage`);
 * - `passive`: a passive skill grants it (`PassiveSkills.GrantedSkill`), an ascendancy's among them;
 * - `itemMod`: a mod grants it, a unique item's among them (`ModGrantedSkills`);
 * - `itemBase`: an item base has it of its own (`ItemInherentSkills`), a sceptre's or a talisman's, or by its implicit
 *   (`CharacterSkillDisplayMods`): a Parrying Dagger's Parry, a spear's Spear Throw;
 * - `weapon`: a weapon's default attack (`CharacterMeleeSkills`);
 * - `remnant`: a Kalguuran recipe crafts it from Remnants (`Expedition2Recipes`);
 * - `fromGem`: made from another gem (`SkillGems.BaseSkillGem`): binding a monster turns Bind Spectre into "Spectre: {0}".
 */
export type GemOrigin = 'uncut' | 'lineage' | 'passive' | 'itemMod' | 'itemBase' | 'weapon' | 'remnant' | 'fromGem';

/** The order `Gem.origins` lists them in. */
export const GEM_ORIGINS: readonly GemOrigin[] = ['uncut', 'lineage', 'passive', 'itemMod', 'itemBase', 'weapon', 'remnant', 'fromGem'];

export interface GemOriginTables {
  SkillGems: SkillGemRow[];
  SupportGems: SupportGemRow[];
  PassiveSkills: PassiveSkillRow[];
  ModGrantedSkills: ModGrantedSkillRow[];
  ItemInherentSkills: ItemInherentSkillRow[];
  CharacterSkillDisplayMods: CharacterSkillDisplayModRow[];
  CharacterMeleeSkills: CharacterMeleeSkillRow[];
  Expedition2Recipes: Expedition2RecipeRow[];
}

/** The columns the routes read, by table. A decoded table always carries a column it was asked for, empty or not. */
const COLUMNS: Record<keyof GemOriginTables, readonly string[]> = {
  SkillGems: ['CraftingTypes', 'BaseSkillGem'],
  SupportGems: ['IsLineage'],
  PassiveSkills: ['GrantedSkill'],
  ModGrantedSkills: ['Skill'],
  ItemInherentSkills: ['SkillsGranted'],
  CharacterSkillDisplayMods: ['SkillGem'],
  CharacterMeleeSkills: ['MainHand', 'OffHand', 'SkillGems'],
  Expedition2Recipes: ['Reward'],
};

/**
 * A lookup from a `SkillGems` row index to the ways to get that gem, in {@link GEM_ORIGINS} order.
 *
 * @throws when a table lacks a column a route reads ({@link requireColumns}).
 */
export function createGemOrigins(tables: GemOriginTables): (gemIndex: number) => GemOrigin[] {
  // A missing column would read as "no route" and mark gems the game gives as retired, without a word.
  for (const [name, columns] of Object.entries(COLUMNS) as [keyof GemOriginTables, readonly string[]][]) {
    requireColumns(name, tables[name], columns);
  }

  const found = new Map<number, Set<GemOrigin>>();
  const add = (gemIndex: number | null | undefined, origin: GemOrigin): void => {
    if (gemIndex == null) {
      return;
    }

    const set = found.get(gemIndex) ?? new Set<GemOrigin>();

    set.add(origin);
    found.set(gemIndex, set);
  };
  const gemOfBase = new Map<number, number>();

  for (const [index, gem] of tables.SkillGems.entries()) {
    if ((gem.CraftingTypes ?? []).length > 0) {
      add(index, 'uncut');
    }

    if (gem.BaseSkillGem != null) {
      add(index, 'fromGem');
    }

    if (gem.BaseItemType != null) {
      gemOfBase.set(gem.BaseItemType, index);
    }
  }

  for (const row of tables.SupportGems) {
    if (row.IsLineage) {
      add(row.SkillGem, 'lineage');
    }
  }

  for (const row of tables.PassiveSkills) {
    add(row.GrantedSkill, 'passive');
  }

  for (const row of tables.ModGrantedSkills) {
    add(row.Skill, 'itemMod');
  }

  for (const row of tables.ItemInherentSkills) {
    for (const gemIndex of row.SkillsGranted ?? []) {
      add(gemIndex, 'itemBase');
    }
  }

  for (const row of tables.CharacterSkillDisplayMods) {
    add(row.SkillGem, 'itemBase');
  }

  for (const row of tables.CharacterMeleeSkills) {
    for (const gemIndex of row.SkillGems ?? []) {
      add(gemIndex, 'weapon');
    }
  }

  for (const row of tables.Expedition2Recipes) {
    add(row.Reward == null ? null : gemOfBase.get(row.Reward), 'remnant');
  }

  return (gemIndex) => {
    const origins = found.get(gemIndex);

    return origins ? GEM_ORIGINS.filter((origin) => origins.has(origin)) : [];
  };
}

/** An ascendancy whose passive grants a gem's skill. */
export interface GemAscendancy {
  /** `Ascendancy.Id`, as tree-extractor's `ascendancyId`: "Witch2". */
  id: string;
  /** "Blood Mage". */
  name: string;
}

export interface GemAscendancyTables {
  PassiveSkills: PassiveSkillRow[];
  Ascendancy: AscendancyRow[];
}

/**
 * A lookup from a `SkillGems` row index to the ascendancies whose passives grant the gem, each once, in the order of the
 * passives. One the game has not released (disabled, or named "[DNT-UNUSED] ...") is left out.
 *
 * @throws when a table lacks a column it reads ({@link requireColumns}).
 */
export function createGemAscendancies({ PassiveSkills, Ascendancy }: GemAscendancyTables): (gemIndex: number) => GemAscendancy[] {
  requireColumns('PassiveSkills', PassiveSkills, ['GrantedSkill', 'Ascendancy']);
  requireColumns('Ascendancy', Ascendancy, ['Id', 'Name', 'Disabled']);

  const found = new Map<number, Map<string, GemAscendancy>>();

  for (const { GrantedSkill, Ascendancy: index } of PassiveSkills) {
    const { Id: id, Name: name, Disabled: disabled } = (index == null ? undefined : Ascendancy[index]) ?? {};

    if (GrantedSkill == null || !id || !name || disabled || name.startsWith('[DNT')) {
      continue;
    }

    found.set(GrantedSkill, (found.get(GrantedSkill) ?? new Map<string, GemAscendancy>()).set(id, { id, name }));
  }

  return (gemIndex) => [...found.get(gemIndex)?.values() ?? []];
}

/**
 * A pair of weapons a default attack is the attack of (`CharacterMeleeSkills`): the item class in the main hand and in
 * the off hand, as `ItemClasses.Id`. Two ids are no weapon: `Any` stands for anything in that hand, `Unarmed` for an
 * empty one. Claw Stab is `Claw` + `Any`, its dual wield variant `Claw` + `Claw`.
 */
export interface WeaponPair {
  mainHand: string;
  offHand: string;
}

export interface WeaponPairTables {
  CharacterMeleeSkills: CharacterMeleeSkillRow[];
  WieldableClasses: WieldableClassRow[];
  ItemClasses: ItemClassRow[];
}

/**
 * A lookup from a `SkillGems` row index to the weapon pairs the gem is the default attack of, in the table's order;
 * empty for a gem that is no default attack. A pair whose class has no id is left out.
 */
export function createWeaponPairs(tables: WeaponPairTables): (gemIndex: number) => WeaponPair[] {
  const classOf = (wieldable: number | null | undefined): string | undefined => {
    const itemClass = wieldable == null ? undefined : tables.WieldableClasses[wieldable]?.ItemClass;

    return itemClass == null ? undefined : tables.ItemClasses[itemClass]?.Id;
  };
  const pairs = new Map<number, WeaponPair[]>();

  for (const row of tables.CharacterMeleeSkills) {
    const mainHand = classOf(row.MainHand);
    const offHand = classOf(row.OffHand);

    if (mainHand === undefined || offHand === undefined) {
      continue;
    }

    for (const gemIndex of row.SkillGems ?? []) {
      pairs.set(gemIndex, [...pairs.get(gemIndex) ?? [], { mainHand, offHand }]);
    }
  }

  return (gemIndex) => pairs.get(gemIndex) ?? [];
}

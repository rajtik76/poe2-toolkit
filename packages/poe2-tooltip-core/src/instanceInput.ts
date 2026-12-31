/**
 * An item as item-core holds it (`ItemInstance`: a base, a unique on it, its rarity, quality, rolled mods and the augments
 * in its sockets) as the `kind: 'item'` input of `buildTooltip`.
 */

import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import { isTransformed, itemBase, itemDefinition, socketedAugments, uniqueLines } from '@poe2-toolkit/item-core';
import type { CoreAugment, CoreBase, CoreQualityType, ItemInstance, ItemMod, UniqueDefinition, UniqueModLine } from '@poe2-toolkit/item-core';

import { baseSkills } from './itemSkillLines.js';
import type {
  ItemTooltipInput, TooltipAugment, TooltipBone, TooltipItem, TooltipItemGrantedSkill, TooltipItemMod, TooltipMod, TooltipModRung, TooltipPassive, TooltipQualityType, TooltipSkillGem,
} from './types.js';

/** What an item's tooltip is built from beside the item: the extractors' data, each by its name or key. */
export interface ItemInstanceData {
  /** item-extractor's data: the item's base (each of its `baseVariants` an item too, as item-extractor's are), and its unique. */
  items: Readonly<Record<string, TooltipItem & CoreBase>>;
  /** rune-extractor's data: the augments in its sockets. */
  augments: Readonly<Record<string, TooltipAugment & CoreAugment>>;
  /** mod-extractor's data: its implicits and explicits. */
  mods: Readonly<Record<string, TooltipMod>>;
  /** mod-extractor's `descriptions`, and rune-extractor's for the socketed augments: what writes a mod at its roll. */
  descriptions?: StatDescriptions | readonly StatDescriptions[];
  /** mod-extractor's `ladders`, what the advanced view counts a tier over. */
  modLadders?: Readonly<Record<string, TooltipModRung>>;
  /** mod-extractor's `bones`, for the advanced view's tier of a mod only a bone's tag lets on. */
  bones?: readonly TooltipBone[];
  /** The uniques' definitions an app supplies (item-core's `data.uniques`): a unique's ranges and text lines. */
  uniques?: readonly UniqueDefinition[];
  /** gem-extractor's gems, by their key: the name, icon and levels of a skill a definition's `skill` line names. */
  gems?: Readonly<Record<string, TooltipSkillGem>>;
  /**
   * The passives by skill id (tree-core's `TreeData.nodes`): what names the notable an amulet is instilled with and the
   * keystone of a jewel's mod (From Nothing).
   */
  passives?: Readonly<Record<number, TooltipPassive>>;
  /** item-extractor's `qualityTypes`: the kind of quality an item's `qualityType` names. */
  qualityTypes?: Readonly<Record<string, TooltipQualityType & CoreQualityType>>;
}

/** The item's mods, each with its line's ranges where the definition gives its own, then the lines' texts. */
function definedMods(mods: readonly ItemMod[], lines: readonly UniqueModLine[]): TooltipItemMod[] {
  return [
    ...mods.map((mod): TooltipItemMod => {
      const rolls = lines.find((line) => line.id === mod.id)?.rolls;

      return rolls === undefined ? mod : { ...mod, ranges: rolls };
    }),
    ...lines.flatMap((line): TooltipItemMod[] => (line.text === undefined ? [] : [{ text: line.text }])),
  ];
}

/**
 * The kind of quality an item names.
 *
 * @throws when the data does not have it: the item's values would show unraised without a word.
 */
function qualityTypeOf({ qualityTypes = {} }: ItemInstanceData, id: string): TooltipQualityType {
  if (!Object.hasOwn(qualityTypes, id)) {
    throw new Error(`no quality type "${id}": give item-extractor's qualityTypes`);
  }

  return qualityTypes[id]!;
}

/**
 * The tooltip input of an item as item-core holds it: its base by `name` and `item` (the row of the base's name it names
 * where it names one, its `baseVariant`; a unique by its base, its name as
 * `title` and its own flavour text), its rarity, quality and corruption, the base's implicits at the values the item
 * rolled (`ItemInstance.implicits`, an implicit without one at its whole range), its explicits, its enchantments, and the augments in its
 * sockets with the slots of theirs that apply to it (item-core's `socketedAugments`). A unique with a definition
 * (`data.uniques`) has its own implicits in place of its base's, each mod with its line's ranges where they are not the
 * mod's own, and its text lines after them (item-core's `uniqueLines` at its `picks`); the skills its `skill` lines name
 * are its granted skills (their names and icons from `data.gems`), in place of its base's where it has implicits of its
 * own, beside them where it keeps its base's. A unique pair of gloves on Fists of Stone is read by its definition as
 * transformed (item-core's `itemDefinition`) and has no flavour text. `null` for a base, a row of it or a unique the
 * data does not have, and for a unique whose picks its definition does not offer. Spread it to add what the item does
 * not hold: `{ ...input, itemLevel, advanced: true }`.
 *
 * @throws when the item names a kind of quality (`qualityType`) the data does not have.
 */
export function itemInstanceInput(data: ItemInstanceData, instance: ItemInstance): ({ kind: 'item' } & ItemTooltipInput) | null {
  // The row of the base's name the item names, drawn in place of the base (a Shrine Sceptre's Purity of Ice): a row of
  // item-extractor's is an item of its own, as its base is.
  const item = itemBase(data, instance) as (TooltipItem & CoreBase) | undefined;
  const unique = instance.unique !== undefined && Object.hasOwn(data.items, instance.unique) ? data.items[instance.unique] : undefined;

  if (item === undefined || (instance.unique !== undefined && unique === undefined)) {
    return null;
  }

  const definition = itemDefinition(data, instance);
  let lines: ReturnType<typeof uniqueLines> | undefined;

  try {
    lines = definition === undefined ? undefined : uniqueLines(definition, instance.picks);
  } catch {
    // Picks its definition no longer offers: an item the data does not have.
    return null;
  }

  const rolled = new Map((instance.implicits ?? []).map((mod) => [mod.id, mod.values]));
  // A unique from its definition has its own implicits; any other item its base's, at the values it rolled.
  const implicits =
    lines === undefined
      ? (item.implicits ?? []).map((id): TooltipItemMod => (rolled.has(id) ? { id, values: rolled.get(id)! } : id))
      : definedMods(instance.implicits ?? [], lines.implicits);
  const explicits = lines === undefined ? (instance.explicits ?? []) : definedMods(instance.explicits ?? [], lines.explicits);
  // The skills its definition names: in place of its base's where its implicits replace the base's ("Base Implicits:
  // false"), else beside them.
  const named = [...(lines?.implicits ?? []), ...(lines?.explicits ?? [])].flatMap((line): TooltipItemGrantedSkill[] =>
    line.skill === undefined ? [] : [{ gem: line.skill }],
  );
  const skills = named.length === 0 || definition?.implicits !== undefined ? named : [...baseSkills(item), ...named];
  const socketed = socketedAugments(data, instance);
  // As a Martial Artist wears them: the game shows no flavour text on Fists of Stone.
  const transformed = isTransformed(data, item);

  return {
    kind: 'item',
    name: instance.base,
    item,
    mods: data.mods,
    ...(data.descriptions !== undefined && { descriptions: data.descriptions }),
    ...(data.modLadders !== undefined && { modLadders: data.modLadders }),
    ...(data.bones !== undefined && { bones: data.bones }),
    rarity: instance.rarity,
    ...(unique !== undefined && { title: instance.unique!, flavourText: transformed ? null : unique.flavourText, ...(unique.limit != null && { limit: unique.limit }), ...(unique.origin != null && { origin: unique.origin }) }),
    ...(instance.quality !== undefined && { quality: instance.quality }),
    ...(instance.qualityType !== undefined && { qualityType: qualityTypeOf(data, instance.qualityType) }),
    ...(instance.corrupted === true && { corrupted: true }),
    ...(instance.twiceCorrupted === true && { twiceCorrupted: true }),
    ...(instance.sanctified === true && { sanctified: true }),
    ...(instance.mirrored === true && { mirrored: true }),
    ...(instance.hinekorasLock === true && { hinekorasLock: true }),
    ...(instance.foil === true && { foil: true }),
    ...(instance.itemLevel !== undefined && { itemLevel: instance.itemLevel }),
    implicits,
    explicits,
    ...(instance.enchants !== undefined && { enchants: instance.enchants }),
    ...(data.passives !== undefined && { passives: data.passives }),
    ...(skills.length > 0 && { grantedSkills: skills }),
    ...(data.gems !== undefined && { gems: data.gems }),
    ...(socketed.augments.length > 0 && { ...socketed, augmentData: data.augments }),
  };
}

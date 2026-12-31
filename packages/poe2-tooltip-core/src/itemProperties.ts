/**
 * An item's properties as its tooltip shows them: the base's defences, damage and spirit with the item's local mods and
 * its quality applied, and what it requires. The stats are GGG's `local_*` ids, which apply to the item itself and not
 * to the character. The defences and the level are checked against items copied from the game (`gameItems.test.ts` of
 * tooltip-extractor).
 */

import { gameDecimals } from '@poe2-toolkit/ggpk/stat-descriptions';

import { socketedStats } from './augmentTooltip.js';
import { flaskProperties } from './flaskProperties.js';
import type { ItemFlaskProperties } from './flaskProperties.js';
import { itemMods, statTotals } from './itemMods.js';
import type { ItemMod, ModsInput } from './itemMods.js';
import { resolveItem } from './resolvedItem.js';
import type { ByIds, ResolvedItemInput } from './resolvedItem.js';
import { socketedOf } from './socketed.js';
import type { TooltipItem } from './types.js';

/** A value of the item, and whether its mods or quality change it from the base's: the game draws that one in blue. */
export interface ItemValue {
  value: number;
  modified: boolean;
}

/** Damage from one hit of the weapon, low to high. */
export interface ItemDamage {
  min: number;
  max: number;
  modified: boolean;
}

export type ItemElement = 'fire' | 'cold' | 'lightning';

/** What an item's tooltip shows above its mods. A property the item does not have is `null`. */
export interface ItemProperties {
  physical: ItemDamage | null;
  /** Fire, cold and lightning damage, in that order, each only when the weapon deals it. */
  elemental: (ItemDamage & { element: ItemElement })[];
  chaos: ItemDamage | null;
  /** In percent: 5 is 5%. */
  critChance: ItemValue | null;
  /** Whether the weapon "Bifurcates Critical Hits": its hits roll `critChance` twice, and the tooltip writes it twice. */
  bifurcatesCrits: boolean;
  attacksPerSecond: ItemValue | null;
  /** In seconds: a crossbow's. */
  reloadTime: ItemValue | null;
  /** In percent: a shield's. */
  block: ItemValue | null;
  armour: ItemValue | null;
  evasion: ItemValue | null;
  energyShield: ItemValue | null;
  ward: ItemValue | null;
  spirit: ItemValue | null;
  /** A flask's or a charm's recovery, duration and charges; `null` on any other item. */
  flask: ItemFlaskProperties | null;
  /** The character level and the attributes the item needs; 0 for none. */
  requirements: { level: number; str: number; dex: number; int: number };
}

/** What {@link itemProperties} reads of the tooltip's input. */
export type PropertiesInput = ModsInput & Pick<ResolvedItemInput, 'quality' | 'augments' | 'augmentData' | 'augmentSlots' | 'character'>;

type Totals = ReadonlyMap<string, number>;

const ELEMENTS: readonly ItemElement[] = ['fire', 'cold', 'lightning'];

/** Half away from zero, as PoB's `round` (`floor(v + 0.5)`) for the positive values here. */
const round = (value: number, decimals = 0): number => Math.floor(value * 10 ** decimals + 0.5) / 10 ** decimals;

/** The weapon implicits that give part of its base damage to another type, or add to it, unseen in the tooltip. */
const HIDDEN = 'local_weapon_implicit_hidden_';

/**
 * Tabula Rasa's own (its mod `RemoveStatsFromTabulaRasa`): no requirement at all and no energy shield, though its base,
 * a Garment, has both; the game's tooltip shows neither.
 */
const TABULA_RASA = 'local_unique_tabula_rasa_no_requirement_or_energy_shield';

/** "Has +3 to Evasion Rating per 2 player levels": Fists of Stone's defences, by the level of the character that wears them. */
const PER_LEVELS = { evasion: 'local_hand_wraps_evasion_rating_per_2_levels', energyShield: 'local_hand_wraps_energy_shield_per_2_levels', ward: 'local_hand_wraps_ward_per_2_levels' } as const;

/** Sets the level an item requires, whatever its mods: 1 on Fists of Stone. */
const LEVEL_IS = 'local_level_requirement_override';

const sum = (totals: Totals, ...stats: string[]): number => stats.reduce((total, stat) => total + (totals.get(stat) ?? 0), 0);

const has = (totals: Totals, stat: string): boolean => (totals.get(stat) ?? 0) !== 0;

const scaled = (base: number, increased: number, quality = 0): number => round(base * (1 + increased / 100) * (1 + quality / 100));

/** The property values alone, from the stats and the quality: once for the item, once for its base to compare. */
interface Values {
  physical: [number, number] | null;
  elemental: Record<ItemElement, [number, number]>;
  chaos: [number, number];
  critChance: number | null;
  attacksPerSecond: number | null;
  reloadTime: number | null;
  block: number;
  armour: number;
  evasion: number;
  energyShield: number;
  ward: number;
  spirit: number;
}

type WeaponValues = Pick<Values, 'physical' | 'elemental' | 'chaos' | 'critChance' | 'attacksPerSecond' | 'reloadTime'>;

function weaponValues(weapon: NonNullable<TooltipItem['weapon']>, totals: Totals, quality: number): WeaponValues {
  // Base damage another type takes from the physical: a quarterstaff's lightning, a dagger's cold.
  const share = (type: string): number => sum(totals, `${HIDDEN}%_base_damage_is_${type}`) / 100;
  const physicalShare = 1 - Math.min([...ELEMENTS, 'chaos'].map(share).reduce((a, b) => a + b, 0), 1);
  const base = (type: string, end: 'minimum' | 'maximum', damage: number): number =>
    Math.floor(damage * share(type)) + sum(totals, `${HIDDEN}added_${end}_${type}_damage`);
  const flat = (type: string, end: 'minimum' | 'maximum'): number => sum(totals, `local_${end}_added_${type}_damage`);
  const physicalQuality = has(totals, 'local_quality_does_not_increase_damage') ? 0 : quality;
  const physicalIncreased = sum(totals, 'local_physical_damage_+%');
  const physical = (damage: number, end: 'minimum' | 'maximum'): number =>
    scaled(Math.floor(damage * physicalShare) + flat('physical', end), physicalIncreased, physicalQuality);
  const ends = (type: string): [number, number] => [
    base(type, 'minimum', weapon.damageMin) + flat(type, 'minimum'),
    base(type, 'maximum', weapon.damageMax) + flat(type, 'maximum'),
  ];
  const attackSpeed = sum(totals, 'local_attack_speed_+%');
  // The game shortens the attack's time to whole milliseconds, its fraction dropped: a Fanatic Bow's 833 ms with 12% more
  // speed are 743 ms, 1.35 a second. Divided by a whole number: 556 / 1.39 falls short of its 400 as a float.
  const attackTime = Math.trunc((weapon.attackTime * 100) / (100 + attackSpeed));

  return {
    physical: has(totals, 'local_weapon_no_physical_damage')
      ? null
      : [physical(weapon.damageMin, 'minimum'), physical(weapon.damageMax, 'maximum')],
    elemental: { fire: ends('fire'), cold: ends('cold'), lightning: ends('lightning') },
    chaos: ends('chaos'),
    // An exact half to the even digit: a Greatbow's 6.5 x 1.25 = 8.125 is 8.12 in the game.
    critChance: Number(gameDecimals(
      (weapon.critical / 100 + sum(totals, 'local_critical_strike_chance') / 100) * (1 + sum(totals, 'local_critical_strike_chance_+%') / 100),
      2,
    )),
    attacksPerSecond: attackTime > 0 ? Number(gameDecimals(1000 / attackTime, 2)) : null,
    // Attack speed speeds up reloading too.
    reloadTime: weapon.reloadTime > 0
      ? round(round(weapon.reloadTime / 1000, 2) / (1 + (sum(totals, 'local_reload_speed_+%') + attackSpeed) / 100), 2)
      : null,
  };
}

function values(item: TooltipItem, totals: Totals, quality: number, level: number): Values {
  const armour = item.armour ?? { armour: 0, evasion: 0, energyShield: 0, ward: 0, block: 0 };
  const all = 'local_armour_and_evasion_and_energy_shield_+%';
  // Its fraction dropped before the quality: 145.5 at level 97, 174 with 20% in the game.
  const byLevel = (defence: keyof typeof PER_LEVELS): number => Math.floor((sum(totals, PER_LEVELS[defence]) * level) / 2);
  const noWeapon: WeaponValues = {
    physical: null,
    elemental: { fire: [0, 0], cold: [0, 0], lightning: [0, 0] },
    chaos: [0, 0],
    critChance: null,
    attacksPerSecond: null,
    reloadTime: null,
  };

  return {
    ...(item.weapon ? weaponValues(item.weapon, totals, quality) : noWeapon),
    block: Math.floor((armour.block + sum(totals, 'local_additional_block_chance_%')) * (1 + sum(totals, 'local_block_chance_+%') / 100)),
    armour: scaled(
      armour.armour + sum(totals, 'local_base_physical_damage_reduction_rating'),
      sum(totals, 'local_physical_damage_reduction_rating_+%', 'local_armour_and_evasion_+%', 'local_armour_and_energy_shield_+%', all),
      quality,
    ),
    evasion: scaled(
      armour.evasion + byLevel('evasion') + sum(totals, 'local_base_evasion_rating'),
      sum(totals, 'local_evasion_rating_+%', 'local_armour_and_evasion_+%', 'local_evasion_and_energy_shield_+%', all),
      quality,
    ),
    energyShield: has(totals, 'local_hidden_no_energy_shield') || has(totals, TABULA_RASA)
      ? 0
      : scaled(
        armour.energyShield + byLevel('energyShield') + sum(totals, 'local_energy_shield'),
        sum(totals, 'local_energy_shield_+%', 'local_armour_and_energy_shield_+%', 'local_evasion_and_energy_shield_+%', all),
        quality,
      ),
    ward: scaled(armour.ward + byLevel('ward') + sum(totals, 'local_ward'), sum(totals, 'local_ward_+%'), quality),
    spirit: has(totals, 'local_cannot_give_spirit') ? 0 : scaled(item.spirit, sum(totals, 'local_spirit_+%')),
  };
}

/** A value the item has (above 0), marked modified where it differs from the base's. */
function shown(value: number | null, base: number | null): ItemValue | null {
  return value !== null && value > 0 ? { value, modified: value !== base } : null;
}

function damage(ends: readonly [number, number] | null, base: readonly [number, number] | null): ItemDamage | null {
  return ends !== null && ends[0] > 0 && ends[1] > 0
    ? { min: ends[0], max: ends[1], modified: ends[0] !== base?.[0] || ends[1] !== base[1] }
    : null;
}

function requirements(item: TooltipItem, levels: Levels, totals: Totals): ItemProperties['requirements'] {
  // Tabula Rasa's own stat, and a jewel (the game shows a jewel's tooltip with no requirement, its mods' levels aside).
  if (has(totals, TABULA_RASA) || item.itemClass === 'Jewel') {
    return { level: 0, str: 0, dex: 0, int: 0 };
  }

  if (has(totals, 'local_no_attribute_requirements')) {
    return { level: levelOf(item, levels, totals), str: 0, dex: 0, int: 0 };
  }

  const all = sum(totals, 'local_attribute_requirements_+%');
  const attribute = (base: number, flat: number, increased: number): number => Math.floor((base + flat) * (1 + (all + increased) / 100));
  const strAndInt = sum(totals, 'local_strength_and_intelligence_requirement_+');

  return {
    level: levelOf(item, levels, totals),
    str: attribute(item.req.str, sum(totals, 'local_strength_requirement_+') + strAndInt, sum(totals, 'local_strength_requirement_+%')),
    dex: attribute(item.req.dex, sum(totals, 'local_dexterity_requirement_+'), 0),
    int: attribute(item.req.int, sum(totals, 'local_intelligence_requirement_+') + strAndInt, sum(totals, 'local_intelligence_requirement_+%')),
  };
}

/** The levels that raise an item's requirement: those of all its mods, and those its socketed augments require. */
interface Levels {
  mods: readonly Pick<ItemMod, 'mod' | 'fractured'>[];
  augments: readonly number[];
}

/** The part of a mod's level the item requires, in tenths: four fifths, and half of that of a fractured one (`GameConstants.FracturedModLevelRequirementMultiplier`, 0.5). */
const LEVEL_TENTHS = { normal: 8, fractured: 4 } as const;

/**
 * The base's drop level, raised by each mod to four fifths of its level, rounded down (two fifths of a fractured one's: a
 * Bone Wand with one of level 16 requires 6 in the game), and by each socketed augment to
 * the level it requires. Every mod counts, an implicit and a unique's too: a Visceral Quiver (61) with its implicit of
 * level 80 requires 64 in the game, Defiance of Destiny (8) with a mod of level 71 requires 56. A mod may set the level
 * in place of all these ({@link LEVEL_IS}).
 */
function levelOf(item: TooltipItem, { mods, augments }: Levels, totals: Totals): number {
  if (has(totals, LEVEL_IS)) {
    return sum(totals, LEVEL_IS);
  }

  const required = mods.map(({ mod, fractured }) => Math.floor((mod.level * LEVEL_TENTHS[fractured ? 'fractured' : 'normal']) / 10));

  return Math.max(item.dropLevel, ...required, ...augments) + sum(totals, 'local_level_requirement_+');
}

/** {@link itemProperties} of an item looked up already. */
export function propertiesOf(input: PropertiesInput): ItemProperties {
  const { implicits, explicits, enchants } = itemMods(input);
  const own = statTotals([...implicits, ...explicits, ...enchants]);
  const totals = new Map(own);

  const socketed = socketedOf(input);

  // A socketed augment's stats apply as the item's own: a rune's increase to its physical damage. Without the item's
  // slots, only a line that names none: which of a rune's weapon and armour lines the item takes is the slots' to say.
  for (const { augment, bonded, slots } of socketed) {
    // An augment of an older rune-extractor has no stats.
    for (const { stat, value } of [
      ...socketedStats(augment, augment.effectStats ?? [], slots ?? [], own),
      ...(bonded ? socketedStats(augment, augment.bondedStats ?? [], slots ?? [], own) : []),
    ]) {
      totals.set(stat, (totals.get(stat) ?? 0) + value);
    }
  }

  const quality = input.quality ?? 0;
  const level = input.character?.level ?? 0;
  const item = values(input.item, totals, quality, level);
  // The base as it drops, its implicits on it as they rolled: what the explicits, the enchantments and the quality change
  // is drawn as modified, an implicit an explicit raises too.
  const implicitTotals = statTotals(implicits.map((mod) => ({ ...mod, values: mod.given })));
  const base = values(input.item, implicitTotals, 0, level);

  return {
    physical: damage(item.physical, base.physical),
    elemental: ELEMENTS.flatMap((element) => {
      const ends = damage(item.elemental[element], base.elemental[element]);

      return ends ? [{ ...ends, element }] : [];
    }),
    chaos: damage(item.chaos, base.chaos),
    critChance: shown(item.critChance, base.critChance),
    bifurcatesCrits: has(totals, 'local_weapon_roll_crits_twice'),
    attacksPerSecond: shown(item.attacksPerSecond, base.attacksPerSecond),
    reloadTime: shown(item.reloadTime, base.reloadTime),
    block: shown(item.block, base.block),
    armour: shown(item.armour, base.armour),
    evasion: shown(item.evasion, base.evasion),
    energyShield: shown(item.energyShield, base.energyShield),
    ward: shown(item.ward, base.ward),
    spirit: shown(item.spirit, base.spirit),
    flask: flaskProperties(input.item, totals, implicitTotals, quality),
    requirements: requirements(
      input.item,
      {
        mods: [...implicits, ...explicits, ...enchants],
        augments: socketed.flatMap(({ augment }) => augment.levelRequirement ?? []),
      },
      totals,
    ),
  };
}

/** What {@link itemProperties} reads of an item: what its tooltip's input has. */
export type ItemPropertiesInput = ByIds<PropertiesInput>;

/**
 * The properties of an item as its tooltip shows them: the base's values with the rolled values of its mods, the stats
 * of its socketed augments and its quality applied. A value differs from the base's when the explicits, the enchantments, the augments or the quality change it; the implicits are the
 * base's own. A mod given no values (its range) counts by what it does not roll alone; it still raises
 * the level requirement. The defences of Fists of Stone go by the level of the `character`: without one it shows none.
 *
 * @throws for a base, a unique, a mod or an augment the data does not have.
 */
export function itemProperties(input: ItemPropertiesInput): ItemProperties {
  return propertiesOf(resolveItem(input));
}

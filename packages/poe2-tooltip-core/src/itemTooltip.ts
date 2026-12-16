/**
 * An item's tooltip, laid out as the game lays it out: in its rarity's frame, the name (a rare's over its base), then
 * the sections, a separator between each: the class line, the quality and the properties; what it requires; the lines
 * of its socketed augments; its implicit mods; its explicit mods; "Corrupted"; a unique's flavour text. Checked against
 * the game's tooltips of normal, magic, rare and unique items: weapons, armour, a shield, a sceptre and belts.
 * The texts are the game's (`ClientStrings`), the mod lines its stat descriptions, rendered at the values the mods rolled
 * and summed by stat, as the game writes an item's mods.
 */

import { renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';

import { slotStats, socketedLines } from './augmentTooltip.js';
import { TOOLTIP_COLOURS } from './colours.js';
import { itemMods, statTotals } from './itemMods.js';
import type { ItemMod } from './itemMods.js';
import { itemProperties } from './itemProperties.js';
import type { ItemDamage, ItemProperties, ItemValue } from './itemProperties.js';
import { markupInline, markupLines } from './markup.js';
import { clientString } from './strings.js';
import type { TooltipString } from './strings.js';
import type { ItemTooltipInput, Line, Span, Tooltip, TooltipData, TooltipRarity } from './types.js';

/** The `ItemFrameType` row each rarity is framed in. */
export const RARITY_FRAMES: Readonly<Record<TooltipRarity, string>> = {
  normal: 'Normal',
  magic: 'Magic',
  rare: 'Rare',
  unique: 'Unique',
};

/** "Label: value", the label as the game writes it, with the colon it leaves to the tooltip. */
function row(label: TooltipString, value: string, data: TooltipData, colour: string = TOOLTIP_COLOURS.itemValue): Line {
  return [...markupInline(`${clientString(label, data)}: `, TOOLTIP_COLOURS.itemLabel, data), ...markupInline(value, colour, data)];
}

const valueColour = ({ modified }: { modified: boolean }): string => (modified ? TOOLTIP_COLOURS.itemAugmented : TOOLTIP_COLOURS.itemValue);

const range = (damage: ItemDamage, data: TooltipData): string => clientString('damageRange', data, String(damage.min), String(damage.max));

/** A value row the item has, in the colour of whether its mods change it. */
function valueRow(label: TooltipString, value: ItemValue | null, text: (value: number) => string, data: TooltipData): Line[] {
  return value ? [row(label, text(value.value), data, valueColour(value))] : [];
}

/** Each element's row: its label and the colour of its damage. */
const ELEMENT_ROWS = {
  fire: { label: 'fireDamage', colour: TOOLTIP_COLOURS.itemFire },
  cold: { label: 'coldDamage', colour: TOOLTIP_COLOURS.itemCold },
  lightning: { label: 'lightningDamage', colour: TOOLTIP_COLOURS.itemLightning },
} as const;

/** The weapon's rows: its damage by type, a row per element, its critical hit chance, its attack rate and reload time. */
function weaponRows(properties: ItemProperties, data: TooltipData): Line[] {
  const { physical, elemental, chaos } = properties;
  const percent = (value: number): string => clientString('percentage', data, value.toFixed(2));
  const twoDecimals = (value: number): string => value.toFixed(2);

  return [
    ...(physical ? [row('physicalDamage', range(physical, data), data, valueColour(physical))] : []),
    ...elemental.map((damage) => row(ELEMENT_ROWS[damage.element].label, range(damage, data), data, ELEMENT_ROWS[damage.element].colour)),
    ...(chaos ? [row('chaosDamage', range(chaos, data), data, TOOLTIP_COLOURS.itemChaos)] : []),
    ...valueRow('weaponCritChance', properties.critChance, percent, data),
    ...valueRow('attacksPerSecond', properties.attacksPerSecond, twoDecimals, data),
    ...valueRow('reloadTime', properties.reloadTime, twoDecimals, data),
  ];
}

/** The class line, the quality, then the weapon's, the armour's and the spirit rows. */
function propertyRows(input: ItemTooltipInput, properties: ItemProperties, data: TooltipData): Line[] {
  const { item, quality = 0 } = input;
  const label = item.classLabelMarkup ?? item.classLabel ?? null;
  const plain = (value: number): string => String(value);

  return [
    ...(label !== null ? [markupInline(label, TOOLTIP_COLOURS.itemLabel, data)] : []),
    ...(quality > 0 ? [row('itemQuality', `+${clientString('percentage', data, String(quality))}`, data, TOOLTIP_COLOURS.itemAugmented)] : []),
    ...weaponRows(properties, data),
    ...valueRow('blockChance', properties.block, (value) => clientString('percentage', data, String(value)), data),
    ...valueRow('armour', properties.armour, plain, data),
    ...valueRow('evasion', properties.evasion, plain, data),
    ...valueRow('energyShield', properties.energyShield, plain, data),
    ...valueRow('ward', properties.ward, plain, data),
    ...valueRow('spiritValue', properties.spirit, plain, data),
  ];
}

/**
 * "Requires: Level 54, 68 Str, 20 Int": the level when above 1, each attribute it needs. The label is in the label
 * colour, the rest in the value colour; a number above the character's is in the game's red.
 */
function requiresRow(requirements: ItemProperties['requirements'], character: ItemTooltipInput['character'], data: TooltipData): Line[] {
  const text = (value: string): Span[] => markupInline(value, TOOLTIP_COLOURS.itemValue, data);
  const amount = (key: keyof ItemProperties['requirements']): Span[] =>
    markupInline(String(requirements[key]), character && requirements[key] > character[key] ? TOOLTIP_COLOURS.itemUnmet : TOOLTIP_COLOURS.itemValue, data);
  const parts: Line[] = [
    ...(requirements.level > 1 ? [[...text(`${clientString('level', data)} `), ...amount('level')]] : []),
    ...([['str', 'strength'], ['dex', 'dexterity'], ['int', 'intelligence']] as const)
      .filter(([key]) => requirements[key] > 0)
      .map(([key, attribute]) => [...amount(key), ...text(` ${clientString(attribute, data)}`)]),
  ];

  return parts.length > 0
    ? [[...markupInline(clientString('requires', data), TOOLTIP_COLOURS.itemLabel, data), ...parts.flatMap((part, i) => (i > 0 ? [...text(', '), ...part] : part))]]
    : [];
}

/**
 * The mods' lines: those with values summed by stat and rendered through the stat descriptions, in the order the game
 * lists them; those without, their whole range as the mod extractor wrote it. Without the descriptions a mod that has
 * nothing to roll shows its own line.
 *
 * @throws when a mod was given values and the input has no descriptions to render them.
 */
function modLines(mods: readonly ItemMod[], index: StatIndex | null, data: TooltipData): Line[] {
  const rendered = mods.filter((mod) => mod.values !== null && (index !== null || mod.rolled));

  if (rendered.length > 0 && index === null) {
    throw new Error(`mod "${rendered[0]!.id}" has values, and the input has no descriptions to render them`);
  }

  const totals = statTotals(rendered);
  const lines = totals.size > 0 ? written(index!, totals).lines : [];
  const ranges = mods.filter((mod) => !rendered.includes(mod)).flatMap(({ mod }) => mod.statsMarkup ?? mod.stats);

  return [...lines, ...ranges].flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, data));
}

/** Stats summed by stat, written through the descriptions in the order the game lists them, keyword links kept. */
function written(index: StatIndex, totals: ReadonlyMap<string, number>): { lines: string[]; unresolved: string[] } {
  return renderBlock(index, [...totals.keys()], [...totals.values()], { markup: true, descriptionOrder: true });
}

function sumStats(stats: readonly { stat: string; value: number }[]): Map<string, number> {
  const totals = new Map<string, number>();

  for (const { stat, value } of stats) {
    totals.set(stat, (totals.get(stat) ?? 0) + value);
  }

  return totals;
}

/**
 * The socketed augments' lines, as the game writes them on an item: without their slot, the stats of every augment
 * summed by stat (two Greater Iron Runes are one "36% increased Armour, Evasion and Energy Shield"), the bonded ones
 * after the game's "Bonded:" label. Where that cannot be written (no descriptions, an augment of an older rune-extractor,
 * a stat the descriptions lack), each augment's own lines without their slot.
 */
function augmentLines(input: ItemTooltipInput, index: StatIndex | null, data: TooltipData): string[] {
  const augments = input.augments ?? [];
  const slots = input.augmentSlots ?? null;

  if (index !== null && augments.every(({ augment }) => augment.effectStats && augment.bondedStats)) {
    const effects = written(index, sumStats(augments.flatMap(({ augment }) => slotStats(augment.effectStats!, slots))));
    const bonded = written(index, sumStats(augments.flatMap(({ augment, bonded: shown = false }) => (shown ? slotStats(augment.bondedStats!, slots) : []))));

    if (effects.unresolved.length === 0 && bonded.unresolved.length === 0) {
      return [...effects.lines, ...bonded.lines.map((line) => `${clientString('bonded', data)} ${line}`)];
    }
  }

  return augments.flatMap(({ augment, bonded = false }) => socketedLines(augment, slots, bonded, data, false));
}

/** The name lines: a rare's or a unique's name over its base, a magic item's from its affixes. */
function titleLines(input: ItemTooltipInput, rarity: TooltipRarity, explicits: readonly ItemMod[]): string[] {
  const { name, title } = input;

  if (rarity === 'rare' || rarity === 'unique') {
    return title ? [title, name] : [name];
  }

  if (rarity === 'magic' && !title) {
    const affix = (type: string): string[] => explicits.flatMap(({ mod }) => (mod.generationType === type && mod.name ? [mod.name] : []));

    return [[...affix('Prefix'), name, ...affix('Suffix')].join(' ')];
  }

  return [title ?? name];
}

/**
 * @throws when the data has no frame for the rarity, or lacks a game text the tooltip reads (tooltip data from before
 * item tooltips); as `itemMods` and {@link modLines} do, for a mod it cannot look up or render.
 */
export function itemTooltip(input: ItemTooltipInput, data: TooltipData): Tooltip {
  const rarity = input.rarity ?? input.item.rarity;
  const frameId = RARITY_FRAMES[rarity];
  const frame = Object.hasOwn(data.frames ?? {}, frameId) ? data.frames[frameId] : undefined;

  if (!frame) {
    throw new Error(`no item frame "${frameId}"`);
  }

  const { implicits, explicits } = itemMods(input);
  const properties = itemProperties(input);
  const [title, subtitle] = titleLines(input, rarity, explicits);
  const flavour = input.flavourText === undefined ? input.item.flavourText : input.flavourText;
  const index = input.descriptions === undefined ? null : statIndexOf(input.descriptions);

  const sections: Line[][] = [
    propertyRows(input, properties, data),
    requiresRow(properties.requirements, input.character, data),
    augmentLines(input, index, data).flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemAugments, data)),
    modLines(implicits, index, data),
    modLines(explicits, index, data),
    input.corrupted ? [markupInline(clientString('corrupted', data), TOOLTIP_COLOURS.itemCorrupted, data)] : [],
    (flavour ?? []).flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemFlavour, data, { italic: true })),
  ];

  return {
    frame: 'item',
    header: subtitle === undefined ? frame.header : frame.headerDouble,
    title: markupInline(title!, frame.colour, data),
    ...(subtitle !== undefined && { subtitle: markupInline(subtitle, frame.colour, data) }),
    sections: sections.filter((section) => section.length > 0),
    separator: frame.separator,
    anointment: [],
    align: 'center',
  };
}

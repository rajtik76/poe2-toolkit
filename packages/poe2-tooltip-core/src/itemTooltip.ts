/**
 * An item's tooltip, laid out as the game lays it out: in its rarity's frame, the name (a rare's over its base), then
 * the sections, a separator between each: the class line, the quality and the properties; what it requires; the lines
 * of its socketed augments; its implicit mods; its explicit mods; "Corrupted"; a unique's flavour text. Checked against
 * the game's tooltips of normal, magic, rare and unique items: weapons, armour, a shield, a sceptre and belts.
 * The texts are the game's (`ClientStrings`), the mod lines its stat descriptions, rendered at the values the mods rolled
 * and summed by stat, as the game writes an item's mods.
 */

import { renderBlock, renderRolled, statIndexOf, statOrder } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { RenderedBlock, StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';
import { gameTier } from '@poe2-toolkit/mod-extractor/rolls';
import type { RollMod } from '@poe2-toolkit/mod-extractor/rolls';

import { slotStats, socketedLines } from './augmentTooltip.js';
import { TOOLTIP_COLOURS } from './colours.js';
import type { ItemFlaskProperties } from './flaskProperties.js';
import { itemMods, statTotals } from './itemMods.js';
import type { ItemMod } from './itemMods.js';
import { itemProperties } from './itemProperties.js';
import type { ItemDamage, ItemProperties, ItemValue } from './itemProperties.js';
import { markupInline, markupLines } from './markup.js';
import { clientString } from './strings.js';
import type { TooltipString } from './strings.js';
import type {
  ItemTooltipInput, Line, Span, Tooltip, TooltipData, TooltipGrantedItemSkill, TooltipItem, TooltipItemGrantedSkill, TooltipRarity, TooltipSkillGem,
} from './types.js';

/** The `ItemFrameType` row each rarity is framed in. */
export const RARITY_FRAMES: Readonly<Record<TooltipRarity, string>> = {
  normal: 'Normal',
  magic: 'Magic',
  rare: 'Rare',
  unique: 'Unique',
};

/**
 * The `ItemFrameType` row a runeforged item of each rarity is framed in (a base tagged `runeforged`): the runic header,
 * blue where the others are gold.
 */
export const RUNIC_FRAMES: Readonly<Record<TooltipRarity, string>> = {
  normal: 'RunicNormal',
  magic: 'RunicMagic',
  rare: 'RunicRare',
  unique: 'RunicUnique',
};

/** "Label: value", the label as the game writes it, with the colon it leaves to the tooltip. */
function row(label: TooltipString, value: string, data: TooltipData, colour: string = TOOLTIP_COLOURS.itemValue): Line {
  return [...markupInline(`${clientString(label, data)}: `, TOOLTIP_COLOURS.itemLabel, data), ...markupInline(value, colour, data)];
}

/** The item class of jewels: their tooltip ends in how they are used. */
const JEWEL = 'Jewel';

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

/** A value in a game text: in the value colour, or the augmented one where a mod or the quality changes it. */
const marked = ({ value, modified }: ItemValue, text = String(value)): string =>
  `<${modified ? TOOLTIP_COLOURS.itemAugmented : TOOLTIP_COLOURS.itemValue}>{${text}}`;

/** Seconds as the game writes them: a whole number alone, else to two places ("3", "3.50"). */
const seconds = (value: ItemValue): string => marked(value, Number.isInteger(value.value) ? String(value.value) : value.value.toFixed(2));

/**
 * A flask's "Recovers 50 Life over 3 Seconds", a charm's "Lasts 3 Seconds", then "Consumes 10 of 60 Charges on use" and
 * a charm's effect, as Path of Building orders them. The singular text where the number is 1, as the game has both.
 */
function flaskRows(item: ItemTooltipInput['item'], flask: ItemFlaskProperties, charges: number | undefined, data: TooltipData): Line[] {
  const one = (value: ItemValue): boolean => value.value === 1;
  const line = (text: string): Line => markupInline(text, TOOLTIP_COLOURS.itemLabel, data);
  // A flask that recovers all at once has no recovery over time to show.
  const recovery = flask.recovery
    ? flask.recovery.value === 0 ? [] : [line(clientString(
      flask.kind === 'mana' ? (one(flask.duration) ? 'manaRecovery1' : 'manaRecoveryN') : (one(flask.duration) ? 'lifeRecovery1' : 'lifeRecoveryN'),
      data,
      marked(flask.recovery),
      seconds(flask.duration),
    ))]
    : [line(clientString(one(flask.duration) ? 'lasts1' : 'lastsN', data, seconds(flask.duration)))];
  // Flask properties come from the item's flask alone.
  const buff = item.flask!.buff;

  return [
    ...recovery,
    line(clientString(one(flask.chargesMax) ? 'chargesUsed1' : 'chargesUsedN', data, marked(flask.chargesUsed), marked(flask.chargesMax))),
    ...(charges !== undefined
      ? [line(clientString(charges === 1 ? 'charges1' : 'chargesN', data, marked({ value: charges, modified: false })))]
      : []),
    ...(buff ? (buff.linesMarkup ?? buff.lines).flatMap((text) => markupLines(text, TOOLTIP_COLOURS.itemMods, data)) : []),
  ];
}

/** The class line, the quality, then the weapon's, the armour's and the spirit rows. */
function propertyRows(input: ItemTooltipInput, properties: ItemProperties, data: TooltipData): Line[] {
  const { item, quality = 0 } = input;
  const label = item.classLabelMarkup ?? item.classLabel ?? null;
  const plain = (value: number): string => String(value);

  // The advanced view adds the item level: "Wand: Item Level 78".
  const level: Span[] = input.advanced && input.itemLevel !== undefined
    ? [
      { text: `: ${clientString('itemLevel', data)} `, colour: TOOLTIP_COLOURS.itemLabel },
      { text: String(input.itemLevel), colour: TOOLTIP_COLOURS.itemValue },
    ]
    : [];

  return [
    ...(label !== null ? [[...markupInline(label, TOOLTIP_COLOURS.itemLabel, data), ...level]] : []),
    ...(quality > 0 ? [row('itemQuality', `+${clientString('percentage', data, String(quality))}`, data, TOOLTIP_COLOURS.itemAugmented)] : []),
    ...weaponRows(properties, data),
    ...valueRow('blockChance', properties.block, (value) => clientString('percentage', data, String(value)), data),
    ...valueRow('armour', properties.armour, plain, data),
    ...valueRow('evasion', properties.evasion, plain, data),
    ...valueRow('energyShield', properties.energyShield, plain, data),
    ...valueRow('ward', properties.ward, plain, data),
    ...valueRow('spiritValue', properties.spirit, plain, data),
    ...(properties.flask ? flaskRows(item, properties.flask, input.charges, data) : []),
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
 * The mods' lines: those with values summed by stat and rendered through the stat descriptions; those without, their
 * whole range as the mod extractor wrote it. With the descriptions, all of them in the order the game lists them (a
 * base's "Has (1-3) Charm Slots" before its "(20-30)% increased Stun Threshold"), a range by its mod's first stat, one
 * the descriptions do not know last. Without them a mod that has nothing to roll shows its own line.
 *
 * @throws when a mod was given values and the input has no descriptions to render them.
 */
function modLines(mods: readonly ItemMod[], index: StatIndex | null, data: TooltipData, texts: readonly string[] = []): Line[] {
  const rendered = renderedMods(mods, index);
  const totals = statTotals(rendered);
  const summed = totals.size > 0 ? written(index!, totals) : { lines: [], lineStatIds: [] };
  const entries = [
    ...summed.lines.map((line, i) => ({ line, stat: summed.lineStatIds[i]![0] })),
    ...mods.filter((mod) => !rendered.includes(mod)).flatMap(({ mod }) => (mod.statsMarkup ?? mod.stats).map((line) => ({ line, stat: mod.rolls[0]?.stat }))),
  ];
  const place = ({ stat }: { stat: string | undefined }): number => (stat === undefined ? Infinity : (statOrder(index!, stat) ?? Infinity));
  // A stable sort: lines of one place keep the order they came in (two unknown places give NaN, read as a tie).
  const ordered = index === null ? entries : [...entries].sort((a, b) => place(a) - place(b) || 0);

  return [...ordered.map(({ line }) => line), ...texts].flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, data));
}

/**
 * The mods that render through the descriptions: those with values, unless only fixed ones and no descriptions. A mod
 * with a stat the descriptions do not know (descriptions of another set, or older than the mod data) shows its own line
 * instead, as a mod given no values does: rendering it would drop that stat without a word.
 *
 * @throws as {@link modLines}.
 */
function renderedMods(mods: readonly ItemMod[], index: StatIndex | null): ItemMod[] {
  const rendered = mods.filter((mod) => mod.values !== null && (index !== null || mod.rolled));

  if (rendered.length > 0 && index === null) {
    throw new Error(`mod "${rendered[0]!.id}" has values, and the input has no descriptions to render them`);
  }

  return rendered.filter(({ mod }) => mod.rolls.every((roll) => statOrder(index!, roll.stat) !== null));
}

/** One mod's lines in the advanced view: at its values with each range beside them, or its whole range. */
function rolledLines(entry: ItemMod, rendered: boolean, index: StatIndex | null, data: TooltipData): Line[] {
  const { mod, values, ranges } = entry;
  // A unique's ranges where they are not the mod's own.
  const [min, max] = [0, 1].map((end) => mod.rolls.map((roll, i) => (ranges === null ? (end === 0 ? roll.min : roll.max) : ranges[i]![end]!)));
  const lines = rendered
    ? renderRolled(index!, mod.rolls.map((roll) => roll.stat), [...values!], min!, max!, {
      markup: true,
      descriptionOrder: true,
    }).lines
    : (mod.statsMarkup ?? mod.stats);

  return lines.flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, data));
}

/** The mods of each mod data that have what a tier reads, kept per data: a mod without them is no rung of a ladder. */
const RUNGS = new WeakMap<object, Readonly<Record<string, RollMod>>>();

function rungsOf(mods: ItemTooltipInput['mods']): Readonly<Record<string, RollMod>> {
  let rungs = RUNGS.get(mods);

  if (rungs === undefined) {
    rungs = Object.fromEntries(
      Object.entries(mods).filter(([, mod]) => mod.spawnWeights !== undefined && mod.domain !== undefined && mod.group !== undefined),
    ) as Record<string, RollMod>;
    RUNGS.set(mods, rungs);
  }

  return rungs;
}

/**
 * The mod's tier as the game's advanced view counts it, where the item's tags say enough: over `modLadders` when the
 * input gives them, else over the mods of `mods` that have what a tier reads.
 */
function tierOf(input: ItemTooltipInput, id: string): number | null {
  const { item, mods, modLadders } = input;

  return item.tags === undefined ? null : gameTier({ tags: item.tags }, modLadders ?? rungsOf(mods), id);
}

/** A group of mods in the advanced view: the label by its first line, the mark at the right of each mod's first line. */
interface ModGroup {
  label: TooltipString | null;
  mods: readonly ItemMod[];
  mark: (entry: ItemMod) => string | null;
}

/** "T1": a prefix's or a suffix's tier, as the game counts it. The "T" is the game's own: no text of its data holds it. */
const tierMark = (input: ItemTooltipInput) => (entry: ItemMod): string | null => {
  const tier = tierOf(input, entry.id);

  return tier === null ? null : `T${tier}`;
};

/** The explicit mods' groups, in the advanced view's order: prefixes, suffixes, a unique's own mods, then any other. */
function explicitGroups(input: ItemTooltipInput, mods: readonly ItemMod[]): ModGroup[] {
  const of = (type: string): ItemMod[] => mods.filter((entry) => entry.mod.generationType === type);

  return [
    { label: 'prefix', mods: of('Prefix'), mark: tierMark(input) },
    { label: 'suffix', mods: of('Suffix'), mark: tierMark(input) },
    // "U", as the game marks a unique's mod: no text of its data holds it.
    { label: 'unique', mods: of('Unique'), mark: () => 'U' },
    { label: null, mods: mods.filter((entry) => !['Prefix', 'Suffix', 'Unique'].includes(entry.mod.generationType)), mark: () => null },
  ];
}

/**
 * The mods in the game's advanced view (Alt): each on its own, not summed, in groups (the implicits; or the prefixes,
 * the suffixes, a unique's mods), the group's label ("Implicit", "Prefix") at the left edge of its first line and each
 * mod's mark ("I", "T1", "U") at the right edge of its first line.
 *
 * @throws as {@link modLines}.
 */
function advancedModLines(mods: readonly ItemMod[], groups: readonly ModGroup[], index: StatIndex | null, data: TooltipData, texts: readonly string[] = []): Line[] {
  const rendered = renderedMods(mods, index);
  const textLines = texts.flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemMods, data));

  return [...groupLines(rendered, groups, index, data), ...textLines];
}

/** The groups' lines in the advanced view. */
function groupLines(rendered: readonly ItemMod[], groups: readonly ModGroup[], index: StatIndex | null, data: TooltipData): Line[] {
  return groups.flatMap(({ label, mods: group, mark }) => {
    const lines = group.flatMap((entry): Line[] => {
      const [first, ...rest] = rolledLines(entry, rendered.includes(entry), index, data);
      const shown = mark(entry);

      // A mod with no line to show (a hidden stat) has no place for its mark.
      if (first === undefined) {
        return [];
      }

      return [[...(shown !== null ? [{ text: shown, colour: TOOLTIP_COLOURS.itemLabel, edge: 'right' as const }] : []), ...first], ...rest];
    });

    // The group's label by its first line that shows.
    return label !== null && lines.length > 0
      ? [[{ text: clientString(label, data), colour: TOOLTIP_COLOURS.itemLabel, edge: 'left' as const }, ...lines[0]!], ...lines.slice(1)]
      : lines;
  });
}

/** Stats summed by stat, written through the descriptions in the order the game lists them, keyword links kept. */
function written(index: StatIndex, totals: ReadonlyMap<string, number>): RenderedBlock {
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
 * for the item's slots summed by stat (two Greater Iron Runes are one "36% increased Armour, Evasion and Energy
 * Shield"), the bonded ones after the game's "Bonded:" label. Where that cannot be written (no descriptions, an augment
 * of an older rune-extractor, a stat the descriptions lack), each augment's own lines without their slot. Without the
 * item's slots (`augmentSlots`), each augment's lines with their slot, as nothing says which of them the item takes.
 */
function augmentLines(input: ItemTooltipInput, index: StatIndex | null, data: TooltipData): string[] {
  const augments = input.augments ?? [];
  const slots = input.augmentSlots ?? null;

  if (slots === null) {
    return augments.flatMap(({ augment, bonded = false }) => socketedLines(augment, null, bonded, data));
  }

  if (index !== null && augments.every(({ augment }) => augment.effectStats && augment.bondedStats)) {
    const effects = written(index, sumStats(augments.flatMap(({ augment }) => slotStats(augment.effectStats!, slots))));
    const bonded = written(index, sumStats(augments.flatMap(({ augment, bonded: shown = false }) => (shown ? slotStats(augment.bondedStats!, slots) : []))));

    if (effects.unresolved.length === 0 && bonded.unresolved.length === 0) {
      return [...effects.lines, ...bonded.lines.map((line) => `${clientString('bonded', data)} ${line}`)];
    }
  }

  return augments.flatMap(({ augment, bonded = false }) => socketedLines(augment, slots, bonded, data, false));
}

/**
 * "Grants Skill: Level 5 Skeletal Warrior Minion", the skill's icon before it, one line per skill the item grants: the
 * ones `grantedSkills` gives, else the base's skills of its implicits (not one granted only in the off hand) and its one
 * inherent skill over its level range; then the skills of its mods, over their level range, each once, but those
 * `grantedSkills` names and those a mod writes the line of itself ("Grants Skill: Unleash"). A base that lists several inherent skills grants one of them: without `grantedSkills` naming
 * it, none of those shows.
 */
/**
 * The skills a base shows of those it grants (item-extractor's `grantedSkills`): those of its implicits but one granted
 * only in the off hand (a one hand sword's Parry, which the game's tooltip leaves out), and its one inherent skill; a
 * base that lists several inherent ones (Lament Amulet) grants one of them, which no table says, and shows none.
 */
export function baseSkills(item: Pick<TooltipItem, 'grantedSkills'>): TooltipItemGrantedSkill[] {
  const base = item.grantedSkills ?? [];
  const inherent = base.filter((skill) => skill.source !== 'implicit');

  return base
    .filter((skill) => (skill.source === 'implicit' && !skill.offHandOnly) || (skill.source !== 'implicit' && inherent.length === 1))
    .map(({ gem }) => ({ gem }));
}

/** A skill gem named by its skill, as an item's "Grants Skill" line names it, else by the gem. */
function bySkillName({ name, skillName, icon, maxLevel }: TooltipSkillGem): TooltipSkillGem {
  return { name: skillName ?? name, icon, maxLevel };
}

function grantedSkillLines(input: ItemTooltipInput, mods: readonly ItemMod[], data: TooltipData): Line[] {
  const base = input.item.grantedSkills ?? [];
  const fromMods = mods.flatMap(({ mod }) => mod.grantedSkills ?? []);
  const given: readonly TooltipItemGrantedSkill[] = input.grantedSkills ?? baseSkills(input.item);
  const named = new Set(given.map(({ gem }) => gem));
  // A mod that writes the skill's line itself ("Grants Skill: Unleash", a Conqueror's) shows it once, its own.
  const shown = (name: string): string => markupInline(clientString('grantedSkillNoLevel', data, name), TOOLTIP_COLOURS.itemMods, data).map((span) => span.text).join('');
  const unwritten = mods.flatMap(({ mod }) => (mod.grantedSkills ?? []).filter((skill) => !mod.stats.includes(shown(skill.name))));
  const modSkills = [...new Set(unwritten.map(({ gem }) => gem))].filter((gem) => !named.has(gem)).map((gem): TooltipItemGrantedSkill => ({ gem }));
  // A gem's skill as the base grants it, else as a mod does, else as gem-extractor has it.
  const known = (gem: string): (TooltipSkillGem & Partial<TooltipGrantedItemSkill>) | undefined =>
    base.find((candidate) => candidate.gem === gem) ??
    fromMods.find((candidate) => candidate.gem === gem) ??
    (input.gems !== undefined && Object.hasOwn(input.gems, gem) ? bySkillName(input.gems[gem]!) : undefined);

  return [...given, ...modSkills].flatMap(({ gem, name, level, maxLevel }) => {
    const skill = gem === undefined ? undefined : known(gem);
    const shownName = skill?.name ?? name;

    if (shownName === undefined) {
      return [];
    }

    // A level, a levelled skill's range, or none for a base's implicit one or a skill known by its name alone.
    const shown = level !== undefined ? String(level) : skill && skill.source !== 'implicit' ? `(1-${skill.maxLevel})` : undefined;
    // The game words a skill with a highest level of the item's apart: "Level 12 Chaos Bolt (Max Level 17)".
    const text = shown === undefined
      ? clientString('grantedSkillNoLevel', data, shownName)
      : maxLevel !== undefined
        ? clientString('grantedSkillNoLevel', data, clientString('grantedSkillMaxLevel', data, shownName, shown, String(maxLevel)))
        : clientString('grantedSkill', data, shownName, shown);
    const icon: Span[] = skill?.icon ? [{ text: '', colour: TOOLTIP_COLOURS.itemMods, image: skill.icon }, { text: ' ', colour: TOOLTIP_COLOURS.itemMods }] : [];
    // The underlined skill, as the game shows its gem's tooltip on it: the gem it names, at the item's level if known.
    const link = gem === undefined ? undefined : { key: gem, ...(level !== undefined && { level }) };
    const spans = markupInline(text, TOOLTIP_COLOURS.itemMods, data).map((span) => (span.underline && link ? { ...span, gem: link } : span));

    return [[...icon, ...spans]];
  });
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
  const frames = data.frames ?? {};
  // A runeforged base's runic frame, where the data has it (tooltip data from before it has not).
  const runic = input.item.tags?.includes('runeforged') === true && Object.hasOwn(frames, RUNIC_FRAMES[rarity]);
  const frameId = runic ? RUNIC_FRAMES[rarity] : RARITY_FRAMES[rarity];
  const frame = Object.hasOwn(frames, frameId) ? frames[frameId] : undefined;

  if (!frame) {
    throw new Error(`no item frame "${frameId}"`);
  }

  const { implicits, explicits, implicitTexts, explicitTexts } = itemMods(input);
  const properties = itemProperties(input);
  const [title, subtitle] = titleLines(input, rarity, explicits);
  const flavour = input.flavourText === undefined ? input.item.flavourText : input.flavourText;
  const index = input.descriptions === undefined ? null : statIndexOf(input.descriptions);

  const sections: Line[][] = [
    propertyRows(input, properties, data),
    requiresRow(properties.requirements, input.character, data),
    augmentLines(input, index, data).flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemAugments, data)),
    // A section of its own, after the socketed augments, as the game shows a sceptre's and a wand's.
    grantedSkillLines(input, [...implicits, ...explicits], data),
    // "I", as the game marks an implicit: no text of its data holds it.
    input.advanced
      ? advancedModLines(implicits, [{ label: 'implicit', mods: implicits, mark: () => 'I' }], index, data, implicitTexts)
      : modLines(implicits, index, data, implicitTexts),
    input.advanced ? advancedModLines(explicits, explicitGroups(input, explicits), index, data, explicitTexts) : modLines(explicits, index, data, explicitTexts),
    input.corrupted ? [markupInline(clientString('corrupted', data), TOOLTIP_COLOURS.itemCorrupted, data)] : [],
    input.sanctified ? [markupInline(clientString('sanctified', data), TOOLTIP_COLOURS.itemSanctified, data)] : [],
    (flavour ?? []).flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemFlavour, data, { italic: true })),
    // A flask's or a charm's line on how it is used.
    input.item.flask
      ? markupLines(clientString(input.item.flask.kind === 'charm' ? 'charmDescription' : 'flaskDescription', data), TOOLTIP_COLOURS.itemDescription, data, { italic: true })
      : [],
    // A jewel's line on how it is used, as the game shows it, in a socket of an item too.
    input.item.itemClass === JEWEL ? markupLines(clientString('jewelDescription', data), TOOLTIP_COLOURS.itemDescription, data, { italic: true }) : [],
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

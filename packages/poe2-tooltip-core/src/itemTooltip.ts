/**
 * An item's tooltip, laid out as the game lays it out: in its rarity's frame, the name (a rare's over its base), then
 * the sections, a separator between each: the class line, the quality and the properties; what it requires (with the
 * class line where nothing stands between them); its enchantments; the lines of its socketed augments; its implicit
 * mods; its explicit mods; "Corrupted"; a unique's flavour text; Hinekora's Lock. Checked against the game's tooltips of normal, magic,
 * rare and unique items: weapons, armour, a shield, a sceptre and belts.
 * The texts are the game's (`ClientStrings`), the mod lines its stat descriptions, rendered at the values the mods rolled
 * and summed by stat, as the game writes an item's mods.
 */

import { renderBlock, renderRange, renderRolled, statIndexOf, statOrder, statValueNames } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { RenderedBlock, StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';
import { enchantmentKind, gameTier, isVaalUnique } from '@poe2-toolkit/mod-extractor/rolls';
import type { RollMod } from '@poe2-toolkit/mod-extractor/rolls';

import { socketedLines, socketedStats } from './augmentTooltip.js';
import { TOOLTIP_COLOURS } from './colours.js';
import { corruptedLines } from './corrupted.js';
import type { ItemFlaskProperties } from './flaskProperties.js';
import { checkItem, UNCERTAIN_MARK } from './itemCheck.js';
import type { CheckedItem } from './itemCheck.js';
import { itemMods, statTotals } from './itemMods.js';
import type { ItemMod, TextLine } from './itemMods.js';
import { propertiesOf } from './itemProperties.js';
import type { ItemDamage, ItemProperties, ItemValue } from './itemProperties.js';
import { skillLines } from './itemSkillLines.js';
import { desecrationTexts, JEWEL, jewelLimit, jewelSize } from './jewels.js';
import { markupInline, markupLines } from './markup.js';
import { instilledLine, passiveNames } from './passiveLines.js';
import type { PassiveName } from './passiveLines.js';
import { missingData, withProblems } from './problems.js';
import type { ResolvedItemInput } from './resolvedItem.js';
import { socketedOf } from './socketed.js';
import { clientString } from './strings.js';
import type { TooltipString } from './strings.js';
import type {
  ItemArt, Line, Span, Tooltip, TooltipData, TooltipMod, TooltipRarity,
} from './types.js';

/** The `ItemFrameType` row each rarity is framed in: the one whose `Rarity` it is, which tooltip-extractor's test holds it to. */
export const RARITY_FRAMES: Readonly<Record<TooltipRarity, string>> = {
  normal: 'Normal',
  magic: 'Magic',
  rare: 'Rare',
  unique: 'Unique',
};

/**
 * The `ItemFrameType` row a runeforged item of each rarity is framed in (a base tagged `runeforged`): the runic header,
 * blue where the others are gold. The table links these rows to no rarity.
 */
export const RUNIC_FRAMES: Readonly<Record<TooltipRarity, string>> = {
  normal: 'RunicNormal',
  magic: 'RunicMagic',
  rare: 'RunicRare',
  unique: 'RunicUnique',
};

/** The `ItemFrameType` row of a foil unique; the table has no runic one. */
export const FOIL_FRAME = 'Foil';

/** "Label: value", with the colon the game leaves to the tooltip. */
function labelled(label: string, value: string, data: TooltipData, colour: string): Line {
  return [...markupInline(`${label}: `, TOOLTIP_COLOURS.itemLabel, data), ...markupInline(value, colour, data)];
}

/** "Label: value", the label as the game writes it. */
function row(label: TooltipString, value: string, data: TooltipData, colour: string = TOOLTIP_COLOURS.itemValue): Line {
  return labelled(clientString(label, data), value, data, colour);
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
  // Once per roll: "9.02%, 9.02%" on Tangletongue, whose hits roll it twice.
  const crit = (value: number): string => (properties.bifurcatesCrits ? `${percent(value)}, ${percent(value)}` : percent(value));
  const twoDecimals = (value: number): string => value.toFixed(2);

  return [
    ...(physical ? [row('physicalDamage', range(physical, data), data, valueColour(physical))] : []),
    ...elemental.map((damage) => row(ELEMENT_ROWS[damage.element].label, range(damage, data), data, ELEMENT_ROWS[damage.element].colour)),
    ...(chaos ? [row('chaosDamage', range(chaos, data), data, TOOLTIP_COLOURS.itemChaos)] : []),
    ...valueRow('weaponCritChance', properties.critChance, crit, data),
    ...valueRow('attacksPerSecond', properties.attacksPerSecond, twoDecimals, data),
    ...valueRow('reloadTime', properties.reloadTime, twoDecimals, data),
  ];
}

/** A value in a game text: in the value colour, or the augmented one where a mod or the quality changes it. */
const coloured = ({ value, modified }: ItemValue, text = String(value)): string =>
  `<${modified ? TOOLTIP_COLOURS.itemAugmented : TOOLTIP_COLOURS.itemValue}>{${text}}`;

/** Seconds as the game writes them: a whole number alone, else to two places ("3", "3.50"). */
const seconds = (value: ItemValue): string => coloured(value, Number.isInteger(value.value) ? String(value.value) : value.value.toFixed(2));

/** The texts of a flask's recovery, for one second and for more: "over 3 Seconds", or "every" for one that works all the time. */
const RECOVERY = {
  life: { over: ['lifeRecovery1', 'lifeRecoveryN'], every: ['lifeRecoveryPer1', 'lifeRecoveryPerN'] },
  mana: { over: ['manaRecovery1', 'manaRecoveryN'], every: ['manaRecoveryPer1', 'manaRecoveryPerN'] },
} as const;

/**
 * A flask's "Recovers 50 Life over 3 Seconds", a charm's "Lasts 3 Seconds", then "Consumes 10 of 60 Charges on use" and
 * a charm's effect, in the game's order. The singular text where the number is 1, as the game has both.
 */
function flaskRows(item: ResolvedItemInput['item'], flask: ItemFlaskProperties, charges: number | undefined, data: TooltipData): Line[] {
  const one = (value: ItemValue): boolean => value.value === 1;
  const line = (text: string): Line => markupInline(text, TOOLTIP_COLOURS.itemLabel, data);
  // A flask that recovers all at once has no recovery over time to show.
  const recovery = flask.recovery
    ? flask.recovery.value === 0 ? [] : [line(clientString(
      RECOVERY[flask.kind === 'mana' ? 'mana' : 'life'][flask.constant ? 'every' : 'over'][one(flask.duration) ? 0 : 1],
      data,
      coloured(flask.recovery),
      seconds(flask.duration),
    ))]
    : [line(clientString(one(flask.duration) ? 'lasts1' : 'lastsN', data, seconds(flask.duration)))];
  // Flask properties come from the item's flask alone.
  const buff = item.flask!.buff;

  return [
    ...recovery,
    line(clientString(one(flask.chargesMax) ? 'chargesUsed1' : 'chargesUsedN', data, coloured(flask.chargesUsed), coloured(flask.chargesMax))),
    ...(charges !== undefined
      ? [line(clientString(charges === 1 ? 'charges1' : 'chargesN', data, coloured({ value: charges, modified: false })))]
      : []),
    ...(buff ? (buff.linesMarkup ?? buff.lines).flatMap((text) => markupLines(text, TOOLTIP_COLOURS.itemMods, data)) : []),
  ];
}

/** The class line, where the item has one. The advanced view adds the item level: "Wand: Item Level 78". */
function classRow({ item, origin = item.origin, advanced, itemLevel }: ResolvedItemInput, data: TooltipData): Line[] {
  const itemClass = item.classLabelMarkup ?? item.classLabel ?? null;

  if (itemClass === null) {
    return [];
  }

  const label = origin ? origin.format.replace('{0}', itemClass) : itemClass;
  const level: Span[] = advanced && itemLevel !== undefined
    ? [
      { text: ': ', colour: TOOLTIP_COLOURS.itemLabel },
      { text: `${clientString('itemLevel', data)} ${itemLevel}`, colour: TOOLTIP_COLOURS.itemValue },
    ]
    : [];

  return [[...markupInline(label, TOOLTIP_COLOURS.itemLabel, data), ...level]];
}

/** The quality, then the weapon's, the armour's and the spirit rows. */
function propertyRows(input: ResolvedItemInput, properties: ItemProperties, data: TooltipData): Line[] {
  const { item, quality = 0, qualityType } = input;
  const plain = (value: number): string => String(value);

  return [
    ...(quality > 0 ? [labelled(qualityType?.name ?? clientString('itemQuality', data), `+${clientString('percentage', data, String(quality))}`, data, TOOLTIP_COLOURS.itemAugmented)] : []),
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

/** A jewel's "Limited to: 1" and "Radius: Large" under its class. "Variable" is in the colour of what a mod sets, as in the game. */
function jewelRows(input: ResolvedItemInput, mods: readonly ItemMod[], data: TooltipData): Line[] {
  const limit = jewelLimit(input, mods, data);
  const size = jewelSize(input, mods, data);

  return [
    ...(limit !== null ? [row('limitedTo', limit, data)] : []),
    ...(size !== null ? [row('radius', size.name, data, size.variable ? TOOLTIP_COLOURS.itemAugmented : TOOLTIP_COLOURS.itemValue)] : []),
  ];
}

/**
 * "Requires: Level 54, 68 Str, 20 Int": the level when above 1, each attribute it needs. The label is in the label
 * colour, the rest in the value colour; a number above the character's is in the game's red.
 */
function requiresRow(requirements: ItemProperties['requirements'], character: ResolvedItemInput['character'], data: TooltipData): Line[] {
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

/** What an item's mods are written with. */
export interface ModWriter {
  /** The stat descriptions, `null` for an input without them. */
  index: StatIndex | null;
  /** What a line shows for a passive's skill id. */
  passiveName: PassiveName;
  data: TooltipData;
}

export function modWriter({ descriptions, passives }: Pick<ResolvedItemInput, 'descriptions' | 'passives'>, data: TooltipData): ModWriter {
  return { index: descriptions === undefined ? null : statIndexOf(descriptions), passiveName: passiveNames(passives), data };
}

/**
 * Whom the mods give their stats: a kind of the passives in a jewel's radius, or the item itself. One stat of two of them
 * is not summed, and the lines of each come together. In which order is not known: of two Time-Lost Rubies of the game
 * (1.0.1.2.2) one has its small passives' first, the other its notable ones'. Here as the item has its mods.
 */
const radiusKinds = (mods: readonly ItemMod[]): TooltipMod['radiusPassives'][] => [...new Set(mods.map(({ mod }) => mod.radiusPassives))];

/** A line, marked where it is not certain. */
const marked = (line: string, uncertain: boolean): string => (uncertain ? `${line}${UNCERTAIN_MARK}` : line);

/** The lines of a text in its colour, their spans marked where it is no known modifier. */
function shownLines({ text, unrecognised }: TextLine, colour: string, data: TooltipData): Line[] {
  const lines = markupLines(text, colour, data);

  return unrecognised ? lines.map((line) => line.map((span) => ({ ...span, unrecognised: true as const }))) : lines;
}

/** A line of a mod that gives it to passives in a jewel's radius: "Small Passive Skills in Radius also grant ...". */
function inRadius(kind: TooltipMod['radiusPassives'], line: string, data: TooltipData): string {
  return kind === undefined ? line : clientString(kind === 'small' ? 'radiusSmall' : 'radiusNotable', data, line);
}

/**
 * A mod's own lines, its whole range, each with the stat that places it among the others: the one the descriptions write
 * the line from, the mod's first for a line they write otherwise.
 */
function ownLines(mod: TooltipMod, index: StatIndex | null): { line: string; stat: string | undefined }[] {
  const lines = mod.statsMarkup ?? mod.stats;
  const range = index === null || lines.length < 2
    ? { lines: [], lineStatIds: [] }
    : renderRange(index, mod.rolls.map((roll) => roll.stat), mod.rolls.map((roll) => roll.min), mod.rolls.map((roll) => roll.max), { markup: mod.statsMarkup !== undefined });
  const statOf = new Map(range.lines.map((line, i) => [line, range.lineStatIds[i]![0]]));

  return lines.map((line) => ({ line, stat: statOf.get(line) ?? mod.rolls[0]?.stat }));
}

/** Lines in the order the game lists them, by the stat that places each, one the descriptions do not know last; as they came without the descriptions. */
function inGameOrder<T extends { stat: string | undefined }>(entries: readonly T[], index: StatIndex | null): readonly T[] {
  if (index === null) {
    return entries;
  }

  const place = ({ stat }: T): number => (stat === undefined ? Infinity : (statOrder(index, stat) ?? Infinity));

  // A stable sort: lines of one place keep the order they came in (two unknown places give NaN, read as a tie).
  return [...entries].sort((a, b) => place(a) - place(b) || 0);
}

/**
 * The mods' lines: those with values summed by stat and rendered through the stat descriptions; those without, their
 * whole range as the mod extractor wrote it. With the descriptions, all of them in the order the game lists them (a
 * base's "Has (1-3) Charm Slots" before its "(20-30)% increased Stun Threshold"), a range line by its own stat too, one
 * the descriptions do not know last. Without them a mod that has nothing to roll shows its own line.
 *
 * @throws when a mod was given values and the input has no descriptions to render them, and for a passive a line names
 * that `passives` does not have.
 */
export function summedLines(mods: readonly ItemMod[], writer: ModWriter, texts: readonly TextLine[] = [], colour: string = TOOLTIP_COLOURS.itemMods): Line[] {
  const { index, data } = writer;
  const rendered = renderedMods(mods, index);
  const lines = radiusKinds(mods).flatMap((kind) => {
    const ofKind = mods.filter(({ mod }) => mod.radiusPassives === kind);
    const totals = statTotals(ofKind.filter((mod) => rendered.includes(mod)));
    const summed = totals.size > 0 ? written(index!, totals, writer.passiveName) : { lines: [], lineStatIds: [] };
    // A line several mods are summed in is as certain as the least certain of them.
    const uncertain = new Set(ofKind.flatMap((entry) => (entry.uncertain && rendered.includes(entry) ? entry.mod.rolls.map(({ stat }) => stat) : [])));
    const entries = [
      ...summed.lines.map((line, i) => ({ line, stat: summed.lineStatIds[i]![0], uncertain: summed.lineStatIds[i]!.some((stat) => uncertain.has(stat)), unrecognised: false })),
      ...ofKind.filter((mod) => !rendered.includes(mod)).flatMap((entry) => ownLines(entry.mod, index).map((own) => ({ ...own, uncertain: entry.uncertain, unrecognised: entry.unrecognised !== null }))),
    ];

    return inGameOrder(entries, index).map((entry): TextLine => ({ text: marked(inRadius(kind, entry.line, data), entry.uncertain), unrecognised: entry.unrecognised }));
  });

  return [...lines, ...texts].flatMap((line) => shownLines(line, colour, data));
}

/** What the game marks a desecrated mod with: the band behind its lines and the colour of its tier. */
interface DesecratedMarks {
  band: 'desecratedBand' | 'breachBand';
  tier: string;
}

const ofVaal = ({ mod }: ItemMod): boolean => isVaalUnique(mod);

/** The tag an Altered Collarbone gives an item while it desecrates it: only the desecrated mods of the Genesis Tree weigh on it. */
const BREACH_DESECRATION = 'breach_desecration';

const ofGenesisTree = ({ mod }: ItemMod): boolean => mod.spawnWeights?.some(({ tag, weight }) => tag === BREACH_DESECRATION && weight > 0) === true;

/**
 * An item's explicit mods in the order the game shows them, those of a kind together, and the colour of their lines:
 * fractured, the others, desecrated, crafted. Seen on Eagle Spire, a staff with one of each (1.0.1.2.2). A Vaal unique
 * modifier is of a kind beside a unique's own ({@link kindsOf}). The game's market, a layout of its own, has other orders. An item has desecrated mods of the Genesis Tree or others, not both seen: their order is not known.
 */
const MOD_KINDS: readonly { is: (mod: ItemMod) => boolean; colour: string; marks?: DesecratedMarks }[] = [
  { is: ({ fractured, crafted }) => fractured && crafted, colour: TOOLTIP_COLOURS.itemFracturedCrafted },
  { is: ({ fractured }) => fractured, colour: TOOLTIP_COLOURS.itemFractured },
  { is: (mod) => !mod.crafted && !mod.desecrated && !ofVaal(mod), colour: TOOLTIP_COLOURS.itemMods },
  { is: (mod) => !mod.crafted && !mod.desecrated && ofVaal(mod), colour: TOOLTIP_COLOURS.itemVaalMods },
  { is: (mod) => !mod.crafted && ofGenesisTree(mod), colour: TOOLTIP_COLOURS.itemMods, marks: { band: 'breachBand', tier: TOOLTIP_COLOURS.itemBreachMark } },
  { is: ({ crafted, desecrated }) => !crafted && desecrated, colour: TOOLTIP_COLOURS.itemMods, marks: { band: 'desecratedBand', tier: TOOLTIP_COLOURS.itemDesecratedMark } },
  { is: () => true, colour: TOOLTIP_COLOURS.itemCrafted },
];

const kindOf = (mod: ItemMod): number => MOD_KINDS.findIndex(({ is }) => is(mod));

/** The kind of the mods without a mark, a unique's own among them. */
const OWN_KIND = MOD_KINDS.findIndex(({ colour }) => colour === TOOLTIP_COLOURS.itemMods);

/** The kind of the Vaal unique modifiers, the next one. */
const VAAL_KIND = OWN_KIND + 1;

/**
 * The kinds in the order the usual view has them on an item: {@link MOD_KINDS}, but of a unique's own modifiers and the Vaal
 * ones those come first whose modifier the item has first. Two Soul Tethers of the game (1.0.1.2.2): one that lost its
 * second modifier has the Vaal one last, one that lost its first two has both Vaal ones first.
 */
function kindsOf(mods: readonly ItemMod[]): number[] {
  const kinds = [...MOD_KINDS.keys()];
  const first = mods.map(kindOf).find((kind) => kind === OWN_KIND || kind === VAAL_KIND);

  return first === VAAL_KIND ? kinds.map((kind) => (kind === OWN_KIND ? VAAL_KIND : kind === VAAL_KIND ? OWN_KIND : kind)) : kinds;
}

/**
 * How the game marks the mod when it is a desecrated one: the gem in the header, the band behind its lines, its tier's colour.
 * No mod is desecrated and fractured or crafted: "Desecrated Modifiers cannot be Fractured" (`KeywordPopups` `Abyssalify`),
 * and a crafting and a desecration each add a mod of their own. One an input marks so is drawn by the other mark.
 */
const desecratedMarks = (mod: ItemMod): DesecratedMarks | undefined => MOD_KINDS[kindOf(mod)]!.marks;

/** A band behind so many lines, at both their ends or at one, as a span of the first of them; none where the data lacks its art. */
function band(art: Exclude<keyof ItemArt, 'desecratedSymbol' | 'vaalSymbol' | 'hinekorasLock'>, lines: number, data: TooltipData, edge?: Span['edge']): Span[] {
  return data.art.item === undefined
    ? []
    : [{ text: '', colour: TOOLTIP_COLOURS.itemMods, band: data.art.item[art], ...(edge && { edge }), ...(lines > 1 && { lines }) }];
}

/** The explicit mods' lines, each kind's summed and ordered on its own, then the text lines. */
function explicitLines(mods: readonly ItemMod[], writer: ModWriter, texts: readonly TextLine[]): Line[] {
  return [
    ...kindsOf(mods).flatMap((kind) => {
      const { colour, marks } = MOD_KINDS[kind]!;
      const lines = summedLines(mods.filter((mod) => kindOf(mod) === kind), writer, [], colour);

      // Each on a band of its own: the lines are summed, so none is one mod's.
      return marks ? lines.map((line) => [...band(marks.band, 1, writer.data), ...line]) : lines;
    }),
    ...summedLines([], writer, texts),
  ];
}

/**
 * The mods that render through the descriptions: those with values, unless only fixed ones and no descriptions. A mod
 * with a stat the descriptions do not know (descriptions of another set, or older than the mod data) shows its own line
 * instead, as a mod given no values does: rendering it would drop that stat without a word. A stat the game itself
 * writes no line for (`described: false`: the radius of a jewel) does not count: Heroic Tragedy shows what it rolled.
 *
 * @throws as {@link summedLines}.
 */
function renderedMods(mods: readonly ItemMod[], index: StatIndex | null): ItemMod[] {
  const rendered = mods.filter((mod) => mod.values !== null && (index !== null || mod.rolled));

  if (rendered.length > 0 && index === null) {
    const { id, increase } = rendered[0]!;

    throw missingData(`mod "${id}" has values${increase === 0 ? '' : ` the item raises by ${increase}%`}, and the input has no descriptions to render them`, 'descriptions', id);
  }

  return rendered.filter(({ mod }) => mod.rolls.every((roll) => roll.described === false || statOrder(index!, roll.stat) !== null));
}

/** One mod's lines in the advanced view: at its values with each range beside them, or its whole range. */
function rolledLines(entry: ItemMod, rendered: boolean, { index, passiveName, data }: ModWriter, colour: string): Line[] {
  const { mod, given, ranges } = entry;
  // A unique's ranges where they are not the mod's own. But a value that stands for a name was one of all its names, whichever
  // the option of a definition fixes it to (Mageblood's legacy).
  const isOwn = (stat: string): boolean => ranges === null || (index !== null && statValueNames(index, stat) !== null);
  const [min, max] = [0, 1].map((end) => mod.rolls.map((roll, i) => (isOwn(roll.stat) ? (end === 0 ? roll.min : roll.max) : ranges![i]![end]!)));
  const lines = rendered
    ? renderRolled(index!, mod.rolls.map((roll) => roll.stat), [...given!], min!, max!, {
      markup: true,
      descriptionOrder: true,
      passiveName,
    }).lines
    : inGameOrder(ownLines(mod, index), index).map(({ line }) => line);

  return lines.flatMap((line) => shownLines({ text: marked(inRadius(mod.radiusPassives, line, data), entry.uncertain), unrecognised: entry.unrecognised !== null }, colour, data));
}

/** The mods of each mod data that have what a tier reads, kept per data: a mod without them is no rung of a ladder. */
const RUNGS = new WeakMap<object, Readonly<Record<string, RollMod>>>();

function rungsOf(mods: ResolvedItemInput['mods']): Readonly<Record<string, RollMod>> {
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
function tierOf(input: ResolvedItemInput, id: string): number | null {
  const { item, mods, modLadders, bones } = input;

  return item.tags === undefined ? null : gameTier({ tags: item.tags, itemClass: item.itemClass ?? null }, modLadders ?? rungsOf(mods), id, bones);
}

/** A group of mods in the advanced view: the label by its first line, the mark at the right of each mod's lines. */
interface ModGroup {
  label: TooltipString | null;
  mods: readonly ItemMod[];
  mark: (entry: ItemMod) => string | null;
  /** The colour of a mod's lines, the mods' without one. */
  colour?: (entry: ItemMod) => string;
}

/** "T1": a prefix's or a suffix's tier, as the game counts it. The "T" is the game's own: no text of its data holds it. */
const tierMark = (input: ResolvedItemInput) => (entry: ItemMod): string | null => {
  // A line of text has the tier the app gave it: no data has one.
  const tier = entry.unrecognised === null ? tierOf(input, entry.id) : entry.unrecognised.tier;

  return tier === null ? null : `T${tier}`;
};

/**
 * The explicit mods' groups, in the advanced view's order: prefixes, suffixes, a unique's own mods, then any other; in a
 * group by {@link MOD_KINDS}, those of a kind as the item has them. A Vaal unique modifier stays among the unique's own,
 * where the one it replaced was: the usual view alone has the Vaal ones together.
 */
function explicitGroups(input: ResolvedItemInput, given: readonly ItemMod[]): ModGroup[] {
  const place = (entry: ItemMod): number => (ofVaal(entry) ? OWN_KIND : kindOf(entry));
  const mods = [...given].sort((a, b) => place(a) - place(b));
  const of = (type: string): ItemMod[] => mods.filter((entry) => entry.mod.generationType === type);
  const colour = (entry: ItemMod): string => MOD_KINDS[kindOf(entry)]!.colour;

  return [
    { label: 'prefix', mods: of('Prefix'), mark: tierMark(input), colour },
    { label: 'suffix', mods: of('Suffix'), mark: tierMark(input), colour },
    // "U", as the game marks a unique's mod, and "V" a Vaal unique modifier: no text of its data holds them.
    { label: 'unique', mods: of('Unique'), mark: (entry) => (ofVaal(entry) ? 'V' : 'U'), colour },
    { label: null, mods: mods.filter((entry) => !['Prefix', 'Suffix', 'Unique'].includes(entry.mod.generationType)), mark: () => null, colour },
  ];
}

/**
 * The mods in the game's advanced view (Alt): each on its own, not summed, in groups (the implicits; or the prefixes,
 * the suffixes, a unique's mods), the group's label ("Implicit", "Prefix") at the left edge of its first line and each
 * mod's mark ("I", "T1", "U") at the right edge, level with the middle of its lines. The dark band is one for the whole
 * group at the left, one for each mod at the right.
 *
 * @throws as {@link summedLines}.
 */
function advancedModLines(mods: readonly ItemMod[], groups: readonly ModGroup[], writer: ModWriter, texts: readonly TextLine[] = []): Line[] {
  const rendered = renderedMods(mods, writer.index);
  const textLines = texts.flatMap((line) => shownLines(line, TOOLTIP_COLOURS.itemMods, writer.data));

  return [...groupLines(rendered, groups, writer), ...textLines];
}

/** The groups' lines in the advanced view. */
function groupLines(rendered: readonly ItemMod[], groups: readonly ModGroup[], writer: ModWriter): Line[] {
  return groups.flatMap(({ label, mods, mark, colour = () => TOOLTIP_COLOURS.itemMods }) =>
    grouped(mods.flatMap((entry) => markedMod(rolledLines(entry, rendered.includes(entry), writer, colour(entry)), mark(entry), writer.data, { desecrated: desecratedMarks(entry), vaal: ofVaal(entry) && entry.mod.generationType === 'Unique' })), label, writer.data));
}

/** Spans of a mod or of a group in front of its first line; a mod with no line to show (a hidden stat) has no place for them. */
function inFront(spans: readonly Span[], [first, ...rest]: readonly Line[]): Line[] {
  return first === undefined ? [] : [[...spans, ...first], ...rest];
}

/**
 * A mod's lines in the advanced view: its mark at the right, over a band at that end; a desecrated one's in its colour,
 * over its band at both ends; a Vaal unique modifier's "V" in its own.
 */
function markedMod(lines: readonly Line[], mark: string | null, data: TooltipData, { desecrated, vaal = false }: { desecrated?: DesecratedMarks | undefined; vaal?: boolean } = {}): Line[] {
  const own = desecrated?.tier ?? (vaal ? TOOLTIP_COLOURS.itemVaalMark : undefined);
  // Tooltip data from before the colour of a desecrated mod's tier has the other mods' alone.
  const colour = own !== undefined && Object.hasOwn(data.colours, own) ? own : TOOLTIP_COLOURS.itemEdge;

  return inFront([
    ...(desecrated ? band(desecrated.band, lines.length, data) : band('modBand', lines.length, data, 'right')),
    ...(mark !== null ? [{ text: mark, colour, edge: 'right' as const, ...(lines.length > 1 && { lines: lines.length }) }] : []),
  ], lines);
}

/** A group's lines in the advanced view: one band at the left behind all of them, its label by the first. */
function grouped(lines: readonly Line[], label: TooltipString | null, data: TooltipData): Line[] {
  return inFront([
    ...band('modBand', lines.length, data, 'left'),
    ...(label !== null ? [{ text: clientString(label, data), colour: TOOLTIP_COLOURS.itemEdge, edge: 'left' as const }] : []),
  ], lines);
}

/** Stats summed by stat, written through the descriptions in the order the game lists them, keyword links kept. */
function written(index: StatIndex, totals: ReadonlyMap<string, number>, passiveName: PassiveName): RenderedBlock {
  return renderBlock(index, [...totals.keys()], [...totals.values()], { markup: true, descriptionOrder: true, passiveName });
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
 * Shield"), each augment's raised by the item's `mods` that raise its effect, the bonded ones too, after the game's
 * "Bonded:" label. Where that cannot be written (no descriptions, an augment
 * of an older rune-extractor, a stat the descriptions lack), each augment's own lines without their slot, not raised. Without the
 * item's slots (`augmentSlots`), each augment's lines with their slot, as nothing says which of them the item takes.
 */
function augmentLines(input: ResolvedItemInput, mods: readonly ItemMod[], { index, passiveName, data }: ModWriter): string[] {
  const own = statTotals(mods);
  const augments = socketedOf(input);

  if (index !== null && augments.every(({ augment, slots }) => slots !== null && augment.effectStats && augment.bondedStats)) {
    const effects = written(index, sumStats(augments.flatMap(({ augment, slots }) => socketedStats(augment, augment.effectStats!, slots, own))), passiveName);
    const bondedOnes = written(index, sumStats(augments.flatMap(({ augment, bonded, slots }) => (bonded ? socketedStats(augment, augment.bondedStats!, slots, own) : []))), passiveName);

    if (effects.unresolved.length === 0 && bondedOnes.unresolved.length === 0) {
      return [...effects.lines, ...bondedOnes.lines.map((line) => `${clientString('bonded', data)} ${line}`)];
    }
  }

  return augments.flatMap(({ augment, bonded, slots }) => (slots === null ? socketedLines(augment, null, bonded, data) : socketedLines(augment, slots, bonded, data, false)));
}

/** "E", as the game marks an enchantment in the advanced view, a corruption's and an instilled notable alike: no text of its data holds it. */
const ENCHANT_MARK = 'E';

/**
 * The item's enchantments: the notables it is instilled with, then a corruption's mods, written as its other mods are.
 *
 * @throws as {@link summedLines}, and for a notable `passives` does not have.
 */
function enchantLines(input: ResolvedItemInput, enchants: readonly ItemMod[], texts: readonly TextLine[], writer: ModWriter): Line[] {
  const colour = TOOLTIP_COLOURS.itemEnchants;
  const instilled = enchants.filter(({ id, mod }) => enchantmentKind(id, mod) === 'instilled');
  const mods = enchants.filter((entry) => !instilled.includes(entry));
  const notables = instilled.flatMap((entry) => instilledLine(entry, writer.index, writer.passiveName, writer.data));

  if (!input.advanced) {
    return [...notables, ...summedLines(mods, writer, texts, colour)];
  }

  const rendered = renderedMods(mods, writer.index);

  return [
    // One group without a label: Screamcatcher's has the band at the left too.
    ...grouped([
      ...notables.flatMap((line) => markedMod([line], ENCHANT_MARK, writer.data)),
      ...mods.flatMap((entry) => markedMod(rolledLines(entry, rendered.includes(entry), writer, colour), ENCHANT_MARK, writer.data)),
    ], null, writer.data),
    ...texts.flatMap((line) => shownLines(line, colour, writer.data)),
  ];
}

/** The name lines: a rare's or a unique's name over its base, a magic item's from its affixes. */
function titleLines(input: ResolvedItemInput, rarity: TooltipRarity, explicits: readonly ItemMod[]): string[] {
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

/** The origin whose uniques have a symbol: `Origin.Id`. */
const VAAL = 'Vaal';

/**
 * The symbol in the header: the gem of an item with a desecrated mod, else the mask of a Vaal unique, changed by an orb
 * or not. No other origin has one. An item with both was not seen: no Vaal unique takes a desecration.
 */
function headerSymbol({ item, origin = item.origin }: ResolvedItemInput, explicits: readonly ItemMod[], data: TooltipData): string | undefined {
  return explicits.some(desecratedMarks) ? data.art.item?.desecratedSymbol : origin?.id === VAAL ? data.art.item?.vaalSymbol : undefined;
}

/** The eye of Hinekora's Lock against the height of the text, measured on the game's tooltip. */
const LOCK_HEIGHT = 1.6;

/** Hinekora's Lock: the eye on a line of its own (none where the data lacks its art), what the Lock does under it. */
function lockLines(data: TooltipData): Line[] {
  const image = data.art.item?.hinekorasLock;

  return [
    ...(image === undefined ? [] : [[{ text: '', colour: TOOLTIP_COLOURS.itemDescription, image, imageHeight: LOCK_HEIGHT }]]),
    ...markupLines(clientString('hinekorasLock', data), TOOLTIP_COLOURS.itemDescription, data, { italic: true }),
  ];
}

/** The lines of the item's enchantments, implicits and explicits, in the tooltip's order and as its usual view has them. */
export function itemModLines(input: ResolvedItemInput, data: TooltipData): Line[] {
  const { implicits, explicits, enchants, implicitTexts, explicitTexts, enchantTexts } = itemMods(input);
  const writer = modWriter(input, data);

  return [
    ...enchantLines({ ...input, advanced: false }, enchants, enchantTexts, writer),
    ...summedLines(implicits, writer, implicitTexts),
    ...explicitLines(explicits, writer, explicitTexts),
  ];
}

/**
 * An item's tooltip, drawn from what of the input passes {@link checkItem}, with what does not in `problems`.
 *
 * @throws {TooltipInputError} without an item, and when the data has no frame for the rarity, lacks a game text the
 * tooltip reads (tooltip data from before item tooltips) or what a mod's line is rendered with: with every problem of
 * the input beside it.
 */
export function itemTooltip(input: ResolvedItemInput, data: TooltipData): Tooltip {
  const checked = checkItem(input);

  return withProblems(checked.problems, () => drawn(checked, data));
}

/** The tooltip of an input that passed the check. */
function drawn({ input, notes }: CheckedItem<ResolvedItemInput>, data: TooltipData): Tooltip {
  const rarity = input.rarity ?? input.item.rarity;
  const frames = data.frames ?? {};
  // A runeforged base's runic frame, where the data has it (tooltip data from before it has not).
  const runic = input.item.tags?.includes('runeforged') === true && Object.hasOwn(frames, RUNIC_FRAMES[rarity]);
  const frameId = input.foil ? FOIL_FRAME : runic ? RUNIC_FRAMES[rarity] : RARITY_FRAMES[rarity];
  const frame = Object.hasOwn(frames, frameId) ? frames[frameId] : undefined;

  if (!frame) {
    throw missingData(`no item frame "${frameId}"`, 'data.frames', frameId);
  }

  const { implicits, explicits, enchants, implicitTexts, explicitTexts, enchantTexts } = itemMods(input);
  const properties = propertiesOf(input);
  const [title, subtitle] = titleLines(input, rarity, explicits);
  const flavour = input.flavourText === undefined ? input.item.flavourText : input.flavourText;
  const writer = modWriter(input, data);
  const itemClass = classRow(input, data);
  const rows = [...notes.quality.map((text) => markupInline(text, TOOLTIP_COLOURS.itemAugmented, data)), ...propertyRows(input, properties, data), ...jewelRows(input, [...implicits, ...explicits], data)];
  const requires = requiresRow(properties.requirements, input.character, data);
  const symbol = headerSymbol(input, explicits, data);

  const sections: Line[][] = [
    // The game sets what an item requires apart from its rows, not from its class line alone.
    ...(rows.length > 0 ? [[...itemClass, ...rows], requires] : [[...itemClass, ...requires]]),
    enchantLines(input, enchants, enchantTexts, writer),
    [...augmentLines(input, [...implicits, ...explicits, ...enchants], writer), ...notes.augments].flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemAugments, data)),
    // One section, after the socketed augments, as on Tangletongue and on a Conqueror's belt that grants a skill.
    [
      ...skillLines(input, [...implicits, ...explicits, ...enchants], notes, data),
      // "I", as the game marks an implicit: no text of its data holds it.
      ...(input.advanced
        ? advancedModLines(implicits, [{ label: 'implicit', mods: implicits, mark: () => 'I' }], writer, implicitTexts)
        : summedLines(implicits, writer, implicitTexts)),
    ],
    input.advanced ? advancedModLines(explicits, explicitGroups(input, explicits), writer, explicitTexts) : explicitLines(explicits, writer, explicitTexts),
    // On Fists of Stone "Unmodifiable" alone: an export of corrupted gloves so worn does not have "Corrupted".
    input.item.unmodifiable === true ? [markupInline(clientString('unmodifiable', data), TOOLTIP_COLOURS.itemUnmodifiable, data)] : corruptedLines(input, data),
    input.mirrored ? [markupInline(clientString('mirrored', data), TOOLTIP_COLOURS.itemMirrored, data)] : [],
    input.sanctified ? [markupInline(clientString('sanctified', data), TOOLTIP_COLOURS.itemSanctified, data)] : [],
    (flavour ?? []).flatMap((line) => markupLines(line, TOOLTIP_COLOURS.itemFlavour, data, { italic: true })),
    // A flask's or a charm's line on how it is used.
    input.item.flask
      ? markupLines(clientString(input.item.flask.kind === 'charm' ? 'charmDescription' : 'flaskDescription', data), TOOLTIP_COLOURS.itemDescription, data, { italic: true })
      : [],
    // A jewel's line on how it is used, as the game shows it, in a socket of an item too.
    input.item.itemClass === JEWEL
      ? [clientString('jewelDescription', data), ...desecrationTexts(explicits, data)].flatMap((text) => markupLines(text, TOOLTIP_COLOURS.itemDescription, data, { italic: true }))
      : [],
    input.hinekorasLock ? lockLines(data) : [],
  ];

  return {
    frame: 'item',
    header: subtitle === undefined ? frame.header : frame.headerDouble,
    ...(symbol !== undefined && { symbol }),
    title: markupInline(title!, frame.colour, data),
    ...(subtitle !== undefined && { subtitle: markupInline(subtitle, frame.colour, data) }),
    sections: sections.filter((section) => section.length > 0),
    separator: frame.separator,
    anointment: [],
    align: 'center',
  };
}

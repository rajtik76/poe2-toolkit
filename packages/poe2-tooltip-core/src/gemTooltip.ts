/**
 * A gem's tooltip, laid out as poe2db lays it out: the icon by the title, the gem's rows (level, cost, cast time,
 * ...), its description under the separator, the stat lines of each of its skills in the game's order with each stat
 * set under its label, the quality bonus, the flavour text and the game's line on how a gem is used. The rows follow
 * the game's order; the labels and value templates are the game's own (`ClientStrings`).
 */

import { qualityLines } from '@poe2-toolkit/gem-extractor/quality';
import { gameDecimals } from '@poe2-toolkit/ggpk/stat-descriptions';

import { TOOLTIP_COLOURS } from './colours.js';
import { corruptedLines } from './corrupted.js';
import { checkGem } from './gemCheck.js';
import type { CheckedGem } from './gemCheck.js';
import { markupInline as inline, markupLines } from './markup.js';
import { pickNumbers } from './numbers.js';
import { own } from './own.js';
import { missingData, withProblems } from './problems.js';
import { clientString, hasClientString } from './strings.js';
import type { TooltipString } from './strings.js';
import type {
  Line, SectionStyle, Tooltip, TooltipData, TooltipGem, TooltipGemData, TooltipGemRequirement, TooltipGrantedSkill,
  TooltipPanel, TooltipRangeNumber, TooltipSkill, TooltipSkillLevel, TooltipSkillRange, TooltipSupportPanel,
  TooltipSupportRequirement, TooltipTab, TooltipWeaponRequirement,
} from './types.js';

/** What {@link gemTooltip} is given: the `kind: 'gem'` input of `buildTooltip`. */
export interface GemTooltipInput {
  id: string;
  gemData: TooltipGemData;
  showProblems?: boolean;
  level?: number;
  levelFromCorruption?: number;
  levelFromGlobalModifiers?: number;
  quality?: number;
  corrupted?: boolean;
  twiceCorrupted?: boolean;
  advanced?: boolean;
  supportPanel?: TooltipSupportPanel;
  supportBrackets?: Partial<TooltipSupportRequirement> | null;
}

/**
 * A support's skill boxes: "Supportable Skills" with a tick, "Unsupportable Skills" with a cross, both drawn, an empty
 * one too, as the game does.
 */
function panels(panel: TooltipSupportPanel, data: TooltipData): TooltipPanel[] {
  const art = data.art.gem.supportBox;
  const box = (title: 'supportable' | 'unsupportable', rows: TooltipSupportPanel['supportable']): TooltipPanel => ({
    title: inline(clientString(title, data), TOOLTIP_COLOURS.panelTitle, data),
    supported: title === 'supportable',
    rows: rows.map((row) => ({
      name: inline(row.name, TOOLTIP_COLOURS.panelSkill, data),
      icon: row.icon,
      grantedSkills: row.grantedSkills.map((name) => (name === null ? [] : inline(name, TOOLTIP_COLOURS.panelSkill, data))),
    })),
    ...(art && { art: { box: art[title], branch: art.branch, lastBranch: art.lastBranch } }),
  });

  return [box('supportable', panel.supportable), box('unsupportable', panel.unsupportable)];
}

/** The numbers a skill's rows read at the two ends of what the tooltip shows. */
type RangedKey = 'cooldown' | 'storedUses' | 'reservation' | 'attackSpeed' | 'attackTime' | 'addedAttackTime' | 'attackDamage' | 'spellCritChance' | 'attackCritChance';

/** A value at the first and the last level the tooltip shows. */
type Ends = readonly [number, number];

/** One skill as the tooltip shows it: at one level, or over the gem's level range. */
interface SkillView {
  ends(key: RangedKey): Ends | null;
  /** The level the multipliers and the cast time are read from: the one shown, or the first of the range. */
  first: TooltipSkillLevel | undefined;
  costs: string[];
  stats: string[];
  sets: { label: string; stats: string[]; attackDamage: Ends | null }[];
  /** The bonus from 0 to 20 quality, after every tab. */
  quality: string[];
  /** The bonus of a given quality on its own, under the tab of each stat set it is added to: the first set's, then `sets`'. */
  setQuality: string[][];
  /** The gem levels the tooltip spans; null for a skill with one level shown without a level asked for. */
  levels: Ends | null;
}

interface Section {
  lines: Line[];
  style: SectionStyle;
}

const NUMBERS = { value: TOOLTIP_COLOURS.gemValue, dash: TOOLTIP_COLOURS.gemMuted };

const twoDecimals = (value: number): string => gameDecimals(value, 2);

/** One number, or `(low-high)` where the two ends differ: the extractor writes its ranges the same way. */
function rangeText([low, high]: Ends, format: (value: number) => string = String): string {
  return low === high ? format(low) : `(${format(low)}-${format(high)})`;
}

function bothEnds(range: TooltipRangeNumber | undefined): Ends | null {
  return range && range.from !== null && range.to !== null ? [range.from, range.to] : null;
}

function oneEnd(value: number | null | undefined): Ends | null {
  return value === null || value === undefined ? null : [value, value];
}

/** The level a skill shows for `level`: that one, or the highest below it the skill has (a further skill may have fewer). */
function levelAt(levels: TooltipSkillLevel[], level: number): TooltipSkillLevel | undefined {
  return levels.filter((entry) => entry.level <= level).at(-1) ?? levels[0];
}

function levelView(row: TooltipSkillLevel | undefined, levels: Ends | null, quality: string[]): SkillView {
  return {
    ends: (key) => oneEnd(row?.[key]),
    first: row,
    costs: row?.costs.map((cost) => cost.text) ?? [],
    stats: row?.stats.map((line) => line.markup ?? line.text) ?? [],
    sets: (row?.additionalStatSets ?? []).map((set) => ({
      label: set.label,
      stats: set.stats.map((line) => line.markup ?? line.text),
      attackDamage: oneEnd(set.attackDamage),
    })),
    quality,
    setQuality: [],
    levels,
  };
}

function rangeView(skill: TooltipSkill, range: TooltipSkillRange): SkillView {
  return {
    ends: (key) => bothEnds(range[key]),
    // The range's own first level: a range from the gem's tier starts above level 1.
    first: skill.levels.find((entry) => entry.level === range.from) ?? skill.levels[0],
    costs: range.costs.map((cost) => cost.text),
    stats: range.statsMarkup ?? range.stats,
    sets: (range.additionalStatSets ?? []).map((set) => ({
      label: set.label,
      stats: set.statsMarkup ?? set.stats,
      attackDamage: bothEnds(set.attackDamage),
    })),
    quality: skill.qualityRangeMarkup ?? skill.qualityRange,
    setQuality: [],
    levels: [range.from, range.to],
  };
}

function viewOf(skill: TooltipSkill, level: number | undefined): SkillView {
  if (level !== undefined) {
    const row = levelAt(skill.levels, level);

    return levelView(row, row ? [row.level, row.level] : null, row?.qualityRangeMarkup ?? row?.qualityRange ?? []);
  }

  // The range from the gem's tier, where it has one: the game makes a gem at its tier, never below.
  const range = skill.tierRange ?? skill.range;

  return range ? rangeView(skill, range) : levelView(skill.levels[0], null, skill.qualityRangeMarkup ?? skill.qualityRange);
}

/** A set's lines with a bonus in them: in place of the skill's own lines it adds to, else after them all. */
function withBonus(stats: string[], own: string[], total: string[]): string[] {
  const at = own.length === 0 ? -1 : stats.indexOf(own[0]!);

  return at === -1 ? [...stats, ...total] : stats.flatMap((line, i) => (i === at ? total : own.includes(line) ? [] : [line]));
}

/**
 * The view of a gem with a quality. The game adds the bonus into the skill's lines; its advanced view (`advanced`) shows it
 * on its own with its range, under the tab of each stat set it is added to. Over a level range the lines are ranges, which it is not added into: on its own too, at
 * the last level.
 *
 * @throws when the gem data has a quality bonus but not as data: from before gem-extractor gave `qualityBonuses`.
 */
function withQuality(skill: TooltipSkill, view: SkillView, { level, quality, advanced }: { level: number | undefined; quality: number | undefined; advanced: boolean }): SkillView {
  if (quality === undefined) {
    return view;
  }

  if (skill.qualityBonuses === undefined && skill.qualityRange.length > 0) {
    throw missingData('the gem data has no qualityBonuses, which a tooltip at a quality is worked out from', 'gemData.scaling');
  }

  const bonuses = qualityLines(skill.qualityBonuses ?? [], view.levels?.[1] ?? 1, quality);

  if (advanced || level === undefined) {
    const ofSet = (set: number): string[] => bonuses.flatMap((line) => (line.set === set ? line.bonus : []));

    return { ...view, quality: [], setQuality: [ofSet(0), ...view.sets.map((_, i) => ofSet(i + 1))] };
  }

  const into = (stats: string[], set: number): string[] =>
    quality === 0 ? stats : bonuses.reduce((lines, line) => (line.set === set ? withBonus(lines, line.own, line.total) : lines), stats);

  return { ...view, quality: [], stats: into(view.stats, 0), sets: view.sets.map((set, i) => ({ ...set, stats: into(set.stats, i + 1) })) };
}

/** "Label: value", the label in `labelColour`, the value's numbers picked out. */
function row(label: string, value: string, data: TooltipData, labelColour: string = TOOLTIP_COLOURS.gemLabel): Line {
  return [...inline(label, labelColour, data), ...pickNumbers(inline(value, TOOLTIP_COLOURS.gemValue, data), NUMBERS)];
}

/** "Label: value" with the colon after a label the game writes without one. */
function labelled(label: string, value: string, data: TooltipData): Line {
  return row(`${label}: `, value, data);
}

/** A support's multiplier row: one when cost and reservation share it, otherwise the one it has, reservation first. */
function multiplierRow(level: TooltipSkillLevel | undefined, data: TooltipData): Line[] {
  const cost = level?.costMultiplier ?? null;
  const reservation = level?.reservationMultiplier ?? null;

  if (cost !== null && cost === reservation) {
    return [labelled(clientString('costAndReservationMultiplier', data), `${cost}%`, data)];
  }

  if (reservation !== null) {
    return [labelled(clientString('reservationMultiplier', data), `${reservation}%`, data)];
  }

  return cost !== null ? [labelled(clientString('costMultiplier', data), `${cost}%`, data)] : [];
}

/** The level of a gem that has one alone above 1 (Pinnacle of Power's 20). */
function fixedLevel({ minLevel, maxLevel }: TooltipGem): number | undefined {
  return minLevel === maxLevel ? minLevel : undefined;
}

/** The levels added to a gem's own, or taken, by what changes them. */
interface LevelChanges {
  globalModifiers: number;
  corruption: number;
}

/** What the row of a change reads: one level more, several more, one fewer, several fewer. */
const CHANGE_ROWS: Readonly<Record<keyof LevelChanges, readonly [TooltipString, TooltipString, TooltipString, TooltipString]>> = {
  globalModifiers: ['levelFromGlobalModifiers', 'levelsFromGlobalModifiers', 'levelLostToGlobalModifiers', 'levelsLostToGlobalModifiers'],
  corruption: ['levelFromCorruption', 'levelsFromCorruption', 'levelLostToCorruption', 'levelsLostToCorruption'],
};

/** "-1 Level from Corruption"; none for no change. */
function changeRow(change: keyof LevelChanges, levels: number, data: TooltipData): Line[] {
  if (levels === 0) {
    return [];
  }

  const count = Math.abs(levels);
  const [oneMore, more, oneFewer, fewer] = CHANGE_ROWS[change];
  const text = levels > 0 ? (count === 1 ? oneMore : more) : (count === 1 ? oneFewer : fewer);

  return [inline(clientString(text, data, String(count)), TOOLTIP_COLOURS.gemStats, data)];
}

/**
 * "Level: 17", and where something changed it "18 Levels from Gem" and "-1 Level from Corruption" under it. None for a gem
 * of one fixed level, as the game's Pinnacle of Power.
 */
function levelRows(gem: TooltipGem, levels: Ends, level: number | undefined, changes: LevelChanges, data: TooltipData): Line[] {
  if (fixedLevel(gem) !== undefined) {
    return [];
  }

  // The order of the game's texts (`ClientStrings`): not seen in the game with both.
  const changed = [...changeRow('globalModifiers', changes.globalModifiers, data), ...changeRow('corruption', changes.corruption, data)];
  const plain = labelled(clientString('level', data), rangeText(levels), data);

  if (level === undefined || changed.length === 0) {
    return [plain];
  }

  const maximum = level === gem.maxLevel;
  const own = level === 1 ? (maximum ? 'levelFromGemMax' : 'levelFromGem') : maximum ? 'levelsFromGemMax' : 'levelsFromGem';

  return [
    // Two changes that cancel out leave the number as it was.
    changes.globalModifiers + changes.corruption === 0
      ? plain
      : [...inline(`${clientString('level', data)}: `, TOOLTIP_COLOURS.gemLabel, data), ...inline(rangeText(levels), TOOLTIP_COLOURS.gemStats, data)],
    inline(clientString(own, data, String(level)), TOOLTIP_COLOURS.gemValue, data),
    ...changed,
  ];
}

/** "Quality: +20%". None at 0, as the game. */
function qualityRow(quality: number, data: TooltipData): Line[] {
  return quality > 0
    ? [[
      ...inline(`${clientString('itemQuality', data)}: `, TOOLTIP_COLOURS.gemLabel, data),
      ...inline(`+${clientString('percentage', data, String(quality))}`, TOOLTIP_COLOURS.gemStats, data),
    ]]
    : [];
}

/**
 * A skill's rows in the game's order: a support's multiplier, reservation, cost, cooldown with its stored uses,
 * the attack's speed and times (the cast time otherwise), the critical hit chance, and an attack's damage, as the game does.
 */
function effectRows(
  view: SkillView,
  { attack, support, types }: { attack: boolean; support: boolean; types: readonly string[] | undefined },
  data: TooltipData,
): Line[] {
  const rows: Line[] = support ? multiplierRow(view.first, data) : [];
  const add = (label: string, ends: Ends | null, value: (text: string) => string, format?: (value: number) => string): void => {
    if (ends) {
      rows.push(labelled(label, value(rangeText(ends, format)), data));
    }
  };
  const seconds = (text: string): string => clientString('seconds', data, text);
  const ofBase = (text: string): string => clientString('ofBase', data, text);

  add(clientString(support ? 'supportReservation' : 'reservation', data), view.ends('reservation'), (text) => `${text}${clientString('spirit', data)}`);

  if (view.costs.length > 0) {
    rows.push(labelled(clientString('cost', data), view.costs.join(', '), data));
  }

  const uses = view.ends('storedUses');

  add(clientString('cooldown', data), view.ends('cooldown'), (text) =>
    uses && uses[1] > 1 ? clientString('cooldownUses', data, text, rangeText(uses)) : clientString('cooldownValue', data, text), twoDecimals);

  if (attack) {
    add(clientString('attackSpeed', data), view.ends('attackSpeed'), ofBase);
    add(clientString('attackTime', data), view.ends('attackTime'), seconds, twoDecimals);

    // Asked for only where there is one: tooltip data from before the row lacks its label.
    if (view.ends('addedAttackTime')) {
      add(clientString('addedAttackTime', data), view.ends('addedAttackTime'), (text) => `+${seconds(text)}`, twoDecimals);
    }
  } else {
    rows.push(...timeRow(view, types, data));
  }

  const spell = view.ends('spellCritChance');
  const crit = spell && spell[1] > 0 ? spell : view.ends('attackCritChance');

  if (crit && crit[1] > 0) {
    add(clientString('critChance', data), crit, (text) => `${text}%`, twoDecimals);
  }

  // The first stat set's, whether the sets have tabs or not: a later set's is under its own.
  if (attack) {
    add(clientString('attackDamage', data), view.ends('attackDamage'), (text) => `${text}%`);
  }

  return rows;
}

/** "Requires: Level (1-72), (0-98) Str": the character level and the attributes the levels shown need. */
function requiresRow(requirement: TooltipGemRequirement | undefined, levels: Ends | null, data: TooltipData): Line[] {
  const low = levels ? requirement?.levels[levels[0]] : undefined;
  const high = levels ? requirement?.levels[levels[1]] : undefined;

  if (!low || !high) {
    return [];
  }

  const parts = [`${clientString('level', data)} ${rangeText([low.requiredLevel, high.requiredLevel])}`];

  for (const attribute of ['str', 'dex', 'int'] as const) {
    if (high[attribute] > 0) {
      parts.push(`${rangeText([low[attribute], high[attribute]])} ${clientString(attribute, data)}`);
    }
  }

  return [row(clientString('requires', data), parts.join(', '), data, TOOLTIP_COLOURS.gemTags)];
}

/** A support's "Requires: Level 65", none at level 1: most lineage supports have it, Seraph's Heart and Momentum do not. */
function supportRequiresRow(requirement: TooltipGemRequirement | undefined, data: TooltipData): Line[] {
  const level = requirement?.levels[1]?.requiredLevel ?? 1;

  return level > 1 ? [row(clientString('requires', data), `${clientString('level', data)} ${level}`, data, TOOLTIP_COLOURS.gemTags)] : [];
}

/**
 * "Support Requirements: +5 Int (10)": what a support takes of the character's support gem capacity, each attribute's
 * brackets as the consumer gives them. Tooltip data from before the row lacks its label: the tooltip is built without it.
 */
function supportRequirementRow(
  requirement: TooltipSupportRequirement | null | undefined,
  brackets: Partial<TooltipSupportRequirement> | null | undefined,
  data: TooltipData,
): Line[] {
  if (!requirement || !hasClientString('supportRequirements', data)) {
    return [];
  }

  const parts = (['str', 'dex', 'int'] as const)
    .filter((attribute) => requirement[attribute] > 0)
    .map((attribute) => {
      const bracket = brackets?.[attribute];

      return `+${requirement[attribute]} ${clientString(attribute, data)}${bracket === undefined ? '' : ` (${bracket})`}`;
    });

  return [row(clientString('supportRequirements', data), parts.join(', '), data, TOOLTIP_COLOURS.gemTags)];
}

function weaponRow(requirement: TooltipWeaponRequirement | null, data: TooltipData): Line[] {
  return requirement
    ? [row(clientString('requires', data), requirement.textMarkup ?? requirement.text, data, TOOLTIP_COLOURS.gemTags)]
    : [];
}

/** One line per stat, its numbers in the line's own colour as the game has them. A stat the game words over two lines keeps its line break in a span: it is one line on one band. */
function statLines(lines: string[], data: TooltipData): Line[] {
  return lines.map((stat) =>
    markupLines(stat, TOOLTIP_COLOURS.gemStats, data)
      .reduce((joined, line) => [...joined, { text: '\n', colour: TOOLTIP_COLOURS.gemStats }, ...line]));
}

function description(text: string | null, markup: string | undefined, data: TooltipData): Line[] {
  return text === null ? [] : markupLines(markup ?? text, TOOLTIP_COLOURS.gemDescription, data, { italic: true });
}

/** Whether two values are one: the game leaves out a later set's attack damage where it is the first's. */
function sameEnds(a: Ends | null, b: Ends | null): boolean {
  return a?.[0] === b?.[0] && a?.[1] === b?.[1];
}

/** "Attack Damage: 55%", as the game words a set's attack damage (no "of base", which is the attack speed's). */
function attackDamageRow(ends: Ends, data: TooltipData): Line {
  return labelled(clientString('attackDamage', data), `${rangeText(ends)}%`, data);
}

/** A stat set as the game shows it: its attack damage, then its stat lines on the band. */
function setSections(attackDamage: Ends | null, stats: string[], band: string, data: TooltipData): Section[] {
  return [
    { lines: attackDamage ? [attackDamageRow(attackDamage, data)] : [], style: { align: 'center', before: 'none' } },
    { lines: statLines(stats, data), style: { align: 'center', band, before: attackDamage ? 'none' : 'gap' } },
  ];
}

/** "Additional Effects From Quality:" and the bonus's lines. */
function qualitySections(lines: string[], data: TooltipData): Section[] {
  return [
    // The game's heading starts on a line of its own ("\n<white>{...}"): the break before the section is that line, empty.
    { lines: lines.length > 0 ? [inline(clientString('quality', data).trim(), TOOLTIP_COLOURS.gemValue, data)] : [], style: { align: 'center', before: 'line' } },
    { lines: statLines(lines, data), style: { align: 'center', band: data.art.gem.statLine, before: 'none' } },
  ];
}

/** A tab and what it shows: its own sections, the quality bonus on its own under them, then the tabs under it. */
interface Tab {
  label: string;
  sections: Section[];
  quality: string[];
  tabs: Tab[];
}

/**
 * How long the skill takes to use, as the game shows it by the skill's types: a spell's "Cast Time", "Instant" for one that
 * takes none; another skill's "Use Time", no row for none; none for a persistent skill, whatever its data has, but where a
 * type says so. A skill with no types given has a "Cast Time".
 */
function timeRow(view: SkillView, types: readonly string[] | undefined, data: TooltipData): Line[] {
  if (types?.includes('Persistent') && !types.includes('PersistentShowsCastTime')) {
    return [];
  }

  const time = view.first?.castTime ?? null;
  const row = (label: TooltipString, value: string): Line[] => [labelled(clientString(label, data), value, data)];

  if (time !== null) {
    return row(types === undefined || types.includes('Spell') ? 'castTime' : 'useTime', clientString('seconds', data, twoDecimals(time)));
  }

  // Without its types, whether a skill with no time is instant or none of the kind is not known.
  return view.first !== undefined && types?.includes('Spell') ? row('castTime', clientString('instant', data)) : [];
}

/**
 * A skill as a tab, as the game shows Freezing Trap's: one stat set shows in the tab, named by the set ("Throw"); several
 * show as a tab each under the skill's name ("Freezing Trap": "Primary Explosion | Small Explosions").
 */
function skillTab(view: SkillView, name: string, firstLabel: string, band: string, data: TooltipData): Tab {
  if (view.sets.length === 0) {
    return { label: firstLabel, sections: setSections(null, view.stats, band, data), quality: view.setQuality[0] ?? [], tabs: [] };
  }

  return {
    label: name,
    sections: [],
    quality: [],
    tabs: [
      { label: firstLabel, sections: setSections(null, view.stats, band, data), quality: view.setQuality[0] ?? [], tabs: [] },
      ...view.sets.map((set, i) => ({ label: set.label, sections: setSections(sameEnds(set.attackDamage, view.ends('attackDamage')) ? null : set.attackDamage, set.stats, band, data), quality: view.setQuality[i + 1] ?? [], tabs: [] })),
    ],
  };
}

/**
 * A further skill's tab: its rows, its weapon where the gem's rows do not already say it, its description, then its
 * stat sets.
 */
function grantedTab(skill: TooltipGrantedSkill, view: SkillView, gem: TooltipGem, data: TooltipData): Tab {
  // The skill's own kind, not the gem's: a spell gem can grant an attack, and an attack gem a spell or a mark.
  const attack = skill.levels.some((entry) => entry.attackSpeed !== null || entry.attackTime !== null || entry.attackDamage !== null);
  const name = skill.nameMarkup ?? skill.name ?? gem.name;
  const tab = skillTab(view, name, skill.labelMarkup ?? skill.label ?? name, data.art.gem.statLine, data);
  const weapon = skill.weaponRequirement?.text === gem.weaponRequirement?.text ? null : skill.weaponRequirement;

  return {
    ...tab,
    sections: [
      {
        lines: [...effectRows(view, { attack, support: false, types: skill.skillTypes?.types }, data), ...weaponRow(weapon, data)],
        // Under the tabs the game centres a skill's rows, as it centres a set's attack damage.
        style: { align: 'center', before: 'none' },
      },
      { lines: description(skill.description, skill.descriptionMarkup, data), style: { align: 'center', before: 'gap' } },
      ...tab.sections,
    ],
  };
}

/** The game's line at a gem's foot on how it is used: a support's, a meta gem's or a skill's. */
function footer(gem: TooltipGem, data: TooltipData): Line[] {
  let name: 'supportGem' | 'metaGem' | 'activeGem' = 'activeGem';

  if (gem.kind === 'support') {
    name = 'supportGem';
  } else if (gem.tags.includes('Meta')) {
    name = 'metaGem';
  }

  return markupLines(clientString(name, data), TOOLTIP_COLOURS.gemMuted, data, { italic: true });
}

function shown(sections: Section[]): Section[] {
  return sections.filter((section) => section.lines.length > 0);
}

function tooltipTab(tab: Tab, data: TooltipData): TooltipTab {
  const sections = shown([...tab.sections, ...qualitySections(tab.quality, data)]);

  return {
    label: inline(tab.label, TOOLTIP_COLOURS.gemLabel, data),
    sections: sections.map((section) => section.lines),
    sectionStyles: sections.map((section) => section.style),
    ...(tab.tabs.length > 0 && { tabs: tab.tabs.map((inner) => tooltipTab(inner, data)) }),
  };
}

/**
 * A gem's tooltip, drawn from what of the input passes {@link checkGem}, with what does not in `problems`.
 *
 * @throws {TooltipInputError} without an id the gem data has, and when the tooltip data lacks a game text it reads or the
 * gem data its quality bonus as data: with every problem of the input beside it.
 */
export function gemTooltip(input: GemTooltipInput, data: TooltipData): Tooltip {
  const checked = checkGem(input);

  return withProblems(checked.problems, () => drawn(checked, data));
}

/** The tooltip of a gem that passed the check. */
function drawn({ gem, input, placeholders }: CheckedGem, data: TooltipData): Tooltip {
  const {
    id, gemData, level: given, levelFromCorruption = 0, levelFromGlobalModifiers = 0, quality: percent, corrupted, twiceCorrupted,
    advanced = false, supportPanel, supportBrackets,
  } = input;
  const scaling = own(gemData.scaling, id);
  const requirement = own(gemData.requirements, id);
  const art = data.art.gem;
  const icon = gem.icon ?? gem.itemArt;
  const tags = gem.tagsMarkup ?? gem.tags;
  const support = gem.kind === 'support';
  const attack = gem.tags.includes('Attack');
  const fixed = fixedLevel(gem);
  const level = given ?? fixed;
  // What the skill works at. The gem requires what its own level does.
  const change = levelFromCorruption + levelFromGlobalModifiers;
  const worksAt = level === undefined ? undefined : level + change;

  const seen = (skill: TooltipSkill): SkillView => withQuality(skill, viewOf(skill, worksAt), { level, quality: percent, advanced });
  const main = scaling ? seen(scaling) : levelView(undefined, worksAt === undefined ? null : [worksAt, worksAt], []);
  const ownLevel = fixed ?? (change === 0 ? undefined : level);
  const requiredAt: Ends | null = ownLevel === undefined ? main.levels : [ownLevel, ownLevel];
  const granted = scaling?.grantedSkills ?? [];

  const head: Line[] = [
    ...(tags.length > 1 ? [inline(tags.slice(1).join(', '), TOOLTIP_COLOURS.gemTags, data)] : []),
    ...(gem.families.length > 0 ? [labelled(clientString('category', data), gem.families.map((family) => family.name).join(', '), data)] : []),
    ...(main.levels ? levelRows(gem, main.levels, level, { globalModifiers: levelFromGlobalModifiers, corruption: levelFromCorruption }, data) : []),
    ...qualityRow(percent ?? 0, data),
    ...placeholders.map((text) => inline(text, TOOLTIP_COLOURS.gemStats, data)),
    ...effectRows(main, { attack, support, types: support ? undefined : gem.skillTypes?.types }, data),
    ...(support ? supportRequiresRow(requirement, data) : requiresRow(requirement, requiredAt, data)),
    // After "Requires", as poe2db places it on Greatwolf's Bane.
    ...supportRequirementRow(gem.supportRequirement, supportBrackets, data),
    ...weaponRow(gem.weaponRequirement, data),
  ];

  // The skills in the game's order: the gem's own and each further one a tab, a granted support's lines after them all.
  const order = scaling?.displayOrder ?? [0];
  const skills = order.flatMap((index): Tab[] => {
    const skill = index === 0 ? undefined : granted[index - 1];

    if (index === 0) {
      return [skillTab(main, gem.name, scaling?.labelMarkup ?? scaling?.label ?? gem.name, art.statLine, data)];
    }

    return skill && !skill.support ? [grantedTab(skill, seen(skill), gem, data)] : [];
  });
  const supportLines = order.flatMap((index) => {
    const skill = index === 0 ? undefined : granted[index - 1];

    return skill?.support ? [...seen(skill).stats, ...seen(skill).sets.flatMap((set) => set.stats)] : [];
  });
  // One skill shows its stats, or its sets' tabs, in place; several show a tab each.
  const single = skills.length === 1 ? skills[0]! : undefined;

  // Of one skill with no tabs, the bonus on its own is after a granted support's lines.
  const quality = [...main.quality, ...granted.flatMap((skill) => seen(skill).quality), ...(single?.quality ?? [])];

  const before = shown([
    { lines: head, style: { align: 'left' } },
    // The separator closes the rows: the description, or the stats when there is none, comes after it.
    { lines: description(gem.description, gem.descriptionMarkup, data), style: { align: 'center' } },
    ...(single?.sections ?? []),
  ]);
  const after = shown([
    { lines: statLines(supportLines, data), style: { align: 'center', band: art.statLine, before: 'gap' } },
    ...qualitySections(quality, data),
    { lines: corruptedLines({ corrupted, twiceCorrupted }, data), style: { align: 'center' } },
    {
      lines: gem.flavourText ? markupLines(gem.flavourText, TOOLTIP_COLOURS.gemFlavour, data, { italic: true }) : [],
      style: { align: 'center' },
    },
    { lines: footer(gem, data), style: { align: 'center', before: 'gap' } },
  ]);
  const tabs = single ? single.tabs : skills;
  const sections = [...before, ...after];

  return {
    frame: 'gem',
    header: null,
    banner: gem.lineage ? art.titleLineage : art.title,
    title: inline(gem.name, TOOLTIP_COLOURS.gemTitle, data),
    ...(tags.length > 0 ? { subtitle: inline(tags[0]!, TOOLTIP_COLOURS.gemLabel, data) } : {}),
    ...(icon ? { icon: { image: icon, frame: art.iconFrame } } : {}),
    background: gem.hoverImage ?? art.background,
    ...(art.border && { border: art.border }),
    separator: art.separator,
    sections: sections.map((section) => section.lines),
    sectionStyles: sections.map((section) => section.style),
    ...(tabs.length > 0 && {
      tabs: tabs.map((tab) => tooltipTab(tab, data)),
      tabsAt: before.length,
      tabArt: { active: art.tabActive, inactive: art.tabInactive, divider: art.tabDivider },
    }),
    // Only a support's: the game lists the player's skills under a support gem, not a skill gem. Tooltip data from
    // before the boxes lacks their titles: the tooltip is built without them.
    ...(support && supportPanel && hasClientString('supportable', data) && hasClientString('unsupportable', data) && { panels: panels(supportPanel, data) }),
    anointment: [],
    align: 'left',
  };
}

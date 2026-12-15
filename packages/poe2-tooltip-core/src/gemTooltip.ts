/**
 * A gem's tooltip, laid out as poe2db lays it out: the icon by the title, the gem's rows (tier, level, cost, cast time,
 * ...), its description under the separator, the stat lines of each of its skills in the game's order with each stat
 * set under its label, the quality bonus, the flavour text and the game's line on how a gem is used. The rows follow
 * Path of Building's order (`Classes/GemTooltip.lua`); the labels and value templates are the game's own (`ClientStrings`).
 */

import { TOOLTIP_COLOURS } from './colours.js';
import { markupInline as inline, markupLines } from './markup.js';
import { pickNumbers } from './numbers.js';
import { clientString, hasClientString } from './strings.js';
import type {
  Line, SectionStyle, Tooltip, TooltipData, TooltipGem, TooltipGemRequirement, TooltipGemScaling, TooltipGrantedSkill,
  TooltipPanel, TooltipRangeNumber, TooltipSkill, TooltipSkillLevel, TooltipSkillRange, TooltipSupportPanel,
  TooltipSupportRequirement, TooltipTab, TooltipWeaponRequirement,
} from './types.js';

/** What {@link gemTooltip} is given: the `kind: 'gem'` input of `buildTooltip`. */
export interface GemTooltipInput {
  gem: TooltipGem;
  scaling?: TooltipGemScaling;
  requirement?: TooltipGemRequirement;
  level?: number;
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

/** The label of a support's families. No `ClientStrings` row words it: it is Path of Building's. */
const CATEGORY_LABEL = 'Category';

/** The numbers a skill's rows read at the two ends of what the tooltip shows. */
type RangedKey = 'cooldown' | 'storedUses' | 'reservation' | 'attackSpeed' | 'attackTime' | 'attackDamage' | 'spellCritChance' | 'attackCritChance';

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
  quality: string[];
  /** The gem levels the tooltip spans; null for a skill with one level shown without a level asked for. */
  levels: Ends | null;
}

interface Section {
  lines: Line[];
  style: SectionStyle;
}

const NUMBERS = { value: TOOLTIP_COLOURS.gemValue, dash: TOOLTIP_COLOURS.gemMuted };

const twoDecimals = (value: number): string => value.toFixed(2);

/** One number, or `(low-high)` where the two ends differ: the extractor writes its ranges the same way. */
function rangeText([low, high]: Ends, format: (value: number) => string = String): string {
  return low === high ? format(low) : `(${format(low)}-${format(high)})`;
}

function bothEnds(range: TooltipRangeNumber): Ends | null {
  return range.from !== null && range.to !== null ? [range.from, range.to] : null;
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

/**
 * A skill's rows in Path of Building's order: a support's multiplier, reservation, cost, cooldown with its stored uses,
 * the attack rows of an attack (the cast time otherwise), and the critical hit chance.
 */
function effectRows(
  view: SkillView,
  { attack, support, attackDamage }: { attack: boolean; support: boolean; attackDamage: boolean },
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

    // A skill with further stat sets shows each set's attack damage under its tab instead.
    if (attackDamage) {
      add(clientString('attackDamage', data), view.ends('attackDamage'), (text) => `${text}%`);
    }
  } else {
    add(clientString('castTime', data), oneEnd(view.first?.castTime), seconds, twoDecimals);
  }

  const spell = view.ends('spellCritChance');
  const crit = spell && spell[1] > 0 ? spell : view.ends('attackCritChance');

  if (crit && crit[1] > 0) {
    add(clientString('critChance', data), crit, (text) => `${text}%`, twoDecimals);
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

/**
 * A support's "Requires: Level 65": the gem's own level (`req.level`, `SkillGems.MinLevelReq`), not its level curve,
 * which holds 1 for every support. The game shows it on a support with no tier only (a lineage support, Pinpoint
 * Critical); a support with a tier has none, Momentum's 5 included, and neither has one at level 1.
 */
function supportRequiresRow(gem: TooltipGem, data: TooltipData): Line[] {
  const level = gem.req?.level ?? 0;

  return gem.tier === null && level > 1
    ? [row(clientString('requires', data), `${clientString('level', data)} ${level}`, data, TOOLTIP_COLOURS.gemTags)]
    : [];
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

/** One line per stat. A stat the game words over two lines keeps its line break in a span: it is one line on one band. */
function statLines(lines: string[], data: TooltipData): Line[] {
  return lines.map((stat) =>
    markupLines(stat, TOOLTIP_COLOURS.gemStats, data)
      .map((line) => pickNumbers(line, NUMBERS))
      .reduce((joined, line) => [...joined, { text: '\n', colour: TOOLTIP_COLOURS.gemStats }, ...line]));
}

function description(text: string | null, markup: string | undefined, data: TooltipData): Line[] {
  return text === null ? [] : markupLines(markup ?? text, TOOLTIP_COLOURS.gemDescription, data, { italic: true });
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

/** A tab and what it shows: its own sections, then the tabs under it. */
interface Tab {
  label: string;
  sections: Section[];
  tabs: Tab[];
}

/**
 * A skill as a tab, as the game shows Freezing Trap's: one stat set shows in the tab, named by the set ("Throw"); several
 * show as a tab each under the skill's name ("Freezing Trap": "Primary Explosion | Small Explosions").
 */
function skillTab(view: SkillView, name: string, firstLabel: string, band: string, data: TooltipData): Tab {
  if (view.sets.length === 0) {
    return { label: firstLabel, sections: setSections(null, view.stats, band, data), tabs: [] };
  }

  return {
    label: name,
    sections: [],
    tabs: [
      { label: firstLabel, sections: setSections(view.ends('attackDamage'), view.stats, band, data), tabs: [] },
      ...view.sets.map((set) => ({ label: set.label, sections: setSections(set.attackDamage, set.stats, band, data), tabs: [] })),
    ],
  };
}

/**
 * A further skill's tab: its rows, its weapon where the gem's rows do not already say it, its description, then its
 * stat sets.
 */
function grantedTab(skill: TooltipGrantedSkill, gem: TooltipGem, level: number | undefined, data: TooltipData): Tab {
  const view = viewOf(skill, level);
  // The skill's own kind, not the gem's: a spell gem can grant an attack, and an attack gem a spell or a mark.
  const attack = skill.levels.some((entry) => entry.attackSpeed !== null || entry.attackTime !== null || entry.attackDamage !== null);
  const name = skill.nameMarkup ?? skill.name ?? gem.name;
  const tab = skillTab(view, name, skill.labelMarkup ?? skill.label ?? name, data.art.gem.statLine, data);
  const weapon = skill.weaponRequirement?.text === gem.weaponRequirement?.text ? null : skill.weaponRequirement;

  return {
    ...tab,
    sections: [
      {
        lines: [...effectRows(view, { attack, support: false, attackDamage: view.sets.length === 0 }, data), ...weaponRow(weapon, data)],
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
  const sections = shown(tab.sections);

  return {
    label: inline(tab.label, TOOLTIP_COLOURS.gemLabel, data),
    sections: sections.map((section) => section.lines),
    sectionStyles: sections.map((section) => section.style),
    ...(tab.tabs.length > 0 && { tabs: tab.tabs.map((inner) => tooltipTab(inner, data)) }),
  };
}

export function gemTooltip(
  { gem, scaling, requirement, level, supportPanel, supportBrackets }: GemTooltipInput,
  data: TooltipData,
): Tooltip {
  const art = data.art.gem;
  const icon = gem.icon ?? gem.itemArt;
  const tags = gem.tagsMarkup ?? gem.tags;
  const support = gem.kind === 'support';
  const attack = gem.tags.includes('Attack');
  const main = scaling ? viewOf(scaling, level) : levelView(undefined, level === undefined ? null : [level, level], []);
  const granted = scaling?.grantedSkills ?? [];
  const quality = [...main.quality, ...granted.flatMap((skill) => viewOf(skill, level).quality)];

  const head: Line[] = [
    ...(tags.length > 1 ? [inline(tags.slice(1).join(', '), TOOLTIP_COLOURS.gemTags, data)] : []),
    ...(gem.families.length > 0 ? [labelled(CATEGORY_LABEL, gem.families.map((family) => family.name).join(', '), data)] : []),
    ...(gem.tier !== null ? [labelled(clientString('tier', data), String(gem.tier), data)] : []),
    ...(main.levels ? [labelled(clientString('level', data), rangeText(main.levels), data)] : []),
    ...effectRows(main, { attack, support, attackDamage: main.sets.length === 0 }, data),
    ...(support ? supportRequiresRow(gem, data) : requiresRow(requirement, main.levels, data)),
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

    return skill && !skill.support ? [grantedTab(skill, gem, level, data)] : [];
  });
  const supportLines = order.flatMap((index) => {
    const skill = index === 0 ? undefined : granted[index - 1];

    return skill?.support ? [...viewOf(skill, level).stats, ...viewOf(skill, level).sets.flatMap((set) => set.stats)] : [];
  });
  // One skill shows its stats, or its sets' tabs, in place; several show a tab each.
  const single = skills.length === 1 ? skills[0]! : undefined;

  const before = shown([
    { lines: head, style: { align: 'left' } },
    // The separator closes the rows: the description, or the stats when there is none, comes after it.
    { lines: description(gem.description, gem.descriptionMarkup, data), style: { align: 'center' } },
    ...(single?.sections ?? []),
  ]);
  const after = shown([
    { lines: statLines(supportLines, data), style: { align: 'center', band: art.statLine, before: 'gap' } },
    // The game's heading starts on a line of its own ("\n<white>{...}"): the gap before the section is that line.
    { lines: quality.length > 0 ? [inline(clientString('quality', data).trim(), TOOLTIP_COLOURS.gemValue, data)] : [], style: { align: 'center', before: 'gap' } },
    { lines: statLines(quality, data), style: { align: 'center', band: art.statLine, before: 'none' } },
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

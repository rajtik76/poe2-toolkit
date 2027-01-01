import { pickStatDescriptions, statIndexOf } from '@poe2-toolkit/stat-descriptions';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, Keyword, Line, SectionStyle, Tooltip, TooltipData, TooltipInput, TooltipTab } from '@poe2-toolkit/tooltip-core';
import { classifyNode, shownNode } from '@poe2-toolkit/tree-core';
import type { TreeData } from '@poe2-toolkit/tree-core';
import type { GemSource } from '../data/gemBundle';
import { gemTooltipInput } from '../data/gemTooltip';
import type { ItemSource } from '../data/itemBundle';
import type { RuneSource } from '../data/runeBundle';
import type { TooltipPick } from './urlState';

/** What the panel shows for a pick, each tab's value. */
export interface TooltipStages {
  title: string;
  badges: string[];
  /** What buildTooltip is given: a passive's id and its node, a gem's entries, an augment, an item, or a keyword id. */
  input: TooltipInput;
  tooltip: Tooltip;
  /** The parts of tooltips.json the tooltip draws with. */
  used: {
    colours: Record<string, string>;
    keywords: Record<string, Keyword>;
    art: string[];
    anointments: AnointmentItem[];
  };
}

/**
 * The stages of a pick, or null when the tree or the data has no such node, gem, augment, item or keyword (or the gems,
 * the augments or the items are not loaded).
 */
export function tooltipStages(
  pick: TooltipPick,
  tree: TreeData,
  tooltips: TooltipData,
  gems: GemSource | null = null,
  runes: RuneSource | null = null,
  items: ItemSource | null = null,
): TooltipStages | null {
  if (pick.kind === 'item') {
    const input = items === null ? null : itemTooltipInput(items, pick);
    const item = input?.items[pick.id];

    if (input === null || item === undefined) {
      return null;
    }

    const badges = [
      'item',
      item.rarity === 'unique' ? 'unique' : 'base',
      ...(item.classLabel ? [item.classLabel] : []),
      ...(pick.advanced ? ['advanced (Alt)'] : []),
      ...(pick.quality > 0 ? [`${pick.quality}% quality`] : []),
    ];

    return withUse({ title: item.name, badges, input }, buildTooltip(input, tooltips), tooltips);
  }

  if (pick.kind === 'augment') {
    // Own keys only: "?augment=constructor" must not find the object's prototype.
    const augment = runes !== null && Object.hasOwn(runes.runes, pick.id) ? runes.runes[pick.id] : undefined;

    if (!augment) {
      return null;
    }

    const input: TooltipInput = {
      kind: 'augment',
      id: pick.id,
      augmentData: { [pick.id]: augment },
      ...(pick.socketed && { socketed: pick.slot === null ? true : { slots: [pick.slot] } }),
      ...(pick.bonded && { bonded: true }),
    };
    const badges = [
      'augment',
      augment.type ?? 'no type',
      ...(pick.socketed ? [pick.slot === null ? 'socketed' : `socketed in ${pick.slot}`] : []),
      ...(pick.bonded ? ['bonded'] : []),
    ];

    return withUse({ title: augment.name, badges, input }, buildTooltip(input, tooltips), tooltips);
  }

  if (pick.kind === 'gem') {
    const base = gems === null ? null : gemTooltipInput(gems, pick.key, pick.level ?? undefined);

    if (base === null) {
      return null;
    }

    const gem = base.gemData.gems[pick.key]!;
    const { quality, corruption, twiceCorrupted, globalLevels, advanced } = pick;
    const input: TooltipInput = {
      ...base,
      ...(quality !== undefined && { quality }),
      ...(corruption !== undefined && { corrupted: true, levelFromCorruption: corruption }),
      ...(twiceCorrupted && { twiceCorrupted }),
      ...(globalLevels !== undefined && { levelFromGlobalModifiers: globalLevels }),
      ...(advanced && { advanced }),
    };

    // The gem's kind, not its key: the key is in the URL and the extractor's JSON, and the title names the gem.
    const badges = [
      'gem',
      gem.kind,
      pick.level === null ? 'level range' : `level ${pick.level}`,
      ...(quality === undefined ? [] : [`${quality}% quality`]),
      ...(corruption === undefined ? [] : [twiceCorrupted ? 'twice corrupted' : 'corrupted']),
      ...(globalLevels === undefined ? [] : [`+${globalLevels} from global modifiers`]),
      ...(advanced ? ['advanced (Alt)'] : []),
    ];

    return withUse({ title: gem.name, badges, input }, buildTooltip(input, tooltips), tooltips);
  }

  if (pick.kind === 'keyword') {
    // Own keys only: "?keyword=constructor" must not find the object's prototype.
    const keyword = Object.hasOwn(tooltips.keywords, pick.id) ? tooltips.keywords[pick.id] : undefined;

    if (!keyword) {
      return null;
    }

    const input: TooltipInput = { kind: 'keyword', id: pick.id };

    return withUse({ title: keyword.term, badges: ['keyword', pick.id], input }, buildTooltip(input, tooltips), tooltips);
  }

  const node = shownNode(tree, pick.skill);

  if (!node) {
    return null;
  }

  // The one passive of the tree: the whole would fill the panel's JSON.
  const input: TooltipInput = { kind: 'node', id: pick.skill, tree: { nodes: { [pick.skill]: node } } };
  const tooltip = buildTooltip(input, tooltips);

  return withUse({ title: node.name, badges: [classifyNode(node), String(pick.skill)], input }, tooltip, tooltips);
}

/**
 * What buildTooltip is given for an item: its entry under its id, as item-extractor writes it, the mods it names (its
 * implicits) looked up in mod-extractor's data, and the description blocks those mods' stats need, picked from the
 * mods' descriptions with ggpk's `pickStatDescriptions` (the whole file would fill the panel's JSON). Null for an id
 * the data does not have.
 */
export function itemTooltipInput(source: ItemSource, pick: Extract<TooltipPick, { kind: 'item' }>): Extract<TooltipInput, { kind: 'item' }> | null {
  // Own keys only: "?item=constructor" must not find the object's prototype.
  const item = Object.hasOwn(source.items, pick.id) ? source.items[pick.id] : undefined;

  if (!item) {
    return null;
  }

  const mods = Object.fromEntries(item.implicits.flatMap((id) => (Object.hasOwn(source.mods, id) ? [[id, source.mods[id]!]] : [])));
  const stats = Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat));

  return {
    kind: 'item',
    ...(item.rarity === 'unique' ? { unique: pick.id } : { base: pick.id }),
    items: { [pick.id]: item },
    mods,
    descriptions: pickStatDescriptions(statIndexOf(source.descriptions), stats),
    ...(pick.advanced && { advanced: true }),
    ...(pick.quality > 0 && { quality: pick.quality }),
    ...(pick.showProblems && { showProblems: true }),
  };
}

/** Every line and section style of a tooltip's tabs, the tabs under them too. */
function tabParts(tabs: readonly TooltipTab[]): { lines: Line[]; styles: SectionStyle[] } {
  const inner = tabs.map((tab) => tabParts(tab.tabs ?? []));

  return {
    lines: tabs.flatMap((tab, i) => [tab.label, ...tab.sections.flat(), ...inner[i]!.lines]),
    styles: tabs.flatMap((tab, i) => [...tab.sectionStyles, ...inner[i]!.styles]),
  };
}

function withUse(head: Pick<TooltipStages, 'title' | 'badges' | 'input'>, tooltip: Tooltip, tooltips: TooltipData): TooltipStages {
  const tabs = tabParts(tooltip.tabs ?? []);
  const panels = tooltip.panels ?? [];
  const panelLines = panels.flatMap((panel) => [panel.title, ...panel.rows.flatMap((row) => [row.name, ...row.grantedSkills])]);
  const spans = [tooltip.title, ...(tooltip.subtitle ? [tooltip.subtitle] : []), ...tooltip.sections.flat(), ...tabs.lines, ...panelLines].flat();
  const colours = Object.fromEntries(
    [...new Set(spans.map((span) => span.colour))].flatMap((colour) => (colour in tooltips.colours ? [[colour, tooltips.colours[colour]!]] : [])),
  );
  const keywords = Object.fromEntries(
    [...new Set(spans.flatMap((span) => (span.keyword ? [span.keyword] : [])))].map((id) => [id, tooltips.keywords[id]!]),
  );
  const styles = [...(tooltip.sectionStyles ?? []), ...tabs.styles];
  const art = [
    ...(tooltip.header ? [tooltip.header.left, tooltip.header.middle, tooltip.header.right] : []),
    ...new Set(
      [
        tooltip.banner,
        tooltip.icon?.image,
        tooltip.icon?.frame,
        tooltip.background,
        tooltip.separator,
        tooltip.border,
        // A support's boxes: their own art, not the skills' icons, which are the gems'.
        ...panels.flatMap((panel) => (panel.art ? [panel.art.box, panel.art.branch, panel.art.lastBranch] : [])),
        ...styles.map((style) => style.band),
        ...spans.map((span) => span.image),
        // The icon before an item's name.
        ...spans.map((span) => span.item?.icon),
        // An item's bands, and the gem of a desecrated mod or the mask of a Vaal unique.
        tooltip.symbol,
        ...spans.map((span) => span.band),
      ].flatMap((sprite) => (sprite === undefined ? [] : [sprite])),
    ),
  ];

  return { ...head, tooltip, used: { colours, keywords, art, anointments: tooltip.anointment } };
}

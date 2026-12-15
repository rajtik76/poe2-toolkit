import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, Keyword, Line, SectionStyle, Tooltip, TooltipData, TooltipInput, TooltipNode, TooltipTab } from '@poe2-toolkit/tooltip-core';
import { classifyNode, shownNode } from '@poe2-toolkit/tree-core';
import type { TreeData } from '@poe2-toolkit/tree-core';
import type { GemSource } from '../data/gemBundle';
import { gemTooltipInput } from '../data/gemTooltip';
import type { RuneSource } from '../data/runeBundle';
import type { TooltipPick } from './urlState';

/** What the panel shows for a pick, each tab's value. */
export interface TooltipStages {
  title: string;
  badges: string[];
  /** What buildTooltip is given: the fields of a node it reads, or a keyword id. */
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

/** The fields of a node a tooltip reads (TooltipNode), the ones it has, in a stable order. */
const NODE_FIELDS = [
  'name',
  'nameMarkup',
  'stats',
  'statsMarkup',
  'flavourText',
  'recipe',
  'isNotable',
  'isKeystone',
  'isJewelSocket',
  'isMastery',
  'isAttribute',
  'isAscendancyStart',
  'ascendancyName',
  'classesStart',
] as const satisfies readonly (keyof TooltipNode)[];

export function tooltipNode(node: TooltipNode): TooltipNode {
  return Object.fromEntries(NODE_FIELDS.flatMap((field) => (node[field] === undefined ? [] : [[field, node[field]]]))) as unknown as TooltipNode;
}

/**
 * The stages of a pick, or null when the tree or the data has no such node, gem, augment or keyword (or the gems or the
 * augments are not loaded).
 */
export function tooltipStages(
  pick: TooltipPick,
  tree: TreeData,
  tooltips: TooltipData,
  gems: GemSource | null = null,
  runes: RuneSource | null = null,
): TooltipStages | null {
  if (pick.kind === 'augment') {
    // Own keys only: "?augment=constructor" must not find the object's prototype.
    const augment = runes !== null && Object.hasOwn(runes.runes, pick.name) ? runes.runes[pick.name] : undefined;

    if (!augment) {
      return null;
    }

    const input: TooltipInput = {
      kind: 'augment',
      name: pick.name,
      augment,
      ...(pick.socketed && { socketed: pick.slot === null ? true : { slots: [pick.slot] } }),
      ...(pick.bonded && { bonded: true }),
    };
    const badges = [
      'augment',
      augment.type ?? 'no type',
      ...(pick.socketed ? [pick.slot === null ? 'socketed' : `socketed in ${pick.slot}`] : []),
      ...(pick.bonded ? ['bonded'] : []),
    ];

    return withUse({ title: pick.name, badges, input }, buildTooltip(input, tooltips), tooltips);
  }

  if (pick.kind === 'gem') {
    const input = gems === null ? null : gemTooltipInput(gems, pick.key, pick.level ?? undefined);

    if (input === null) {
      return null;
    }

    const badges = ['gem', pick.key, pick.level === null ? 'level range' : `level ${pick.level}`];

    return withUse({ title: input.gem.name, badges, input }, buildTooltip(input, tooltips), tooltips);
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

  const input: TooltipInput = { kind: 'node', node: tooltipNode(node) };
  const tooltip = buildTooltip(input, tooltips);

  return withUse({ title: node.name, badges: [classifyNode(node), String(pick.skill)], input }, tooltip, tooltips);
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
  const spans = [tooltip.title, ...(tooltip.subtitle ? [tooltip.subtitle] : []), ...tooltip.sections.flat(), ...tabs.lines].flat();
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
        ...styles.map((style) => style.band),
        ...spans.map((span) => span.image),
      ].flatMap((sprite) => (sprite === undefined ? [] : [sprite])),
    ),
  ];

  return { ...head, tooltip, used: { colours, keywords, art, anointments: tooltip.anointment } };
}

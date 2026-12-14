import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { AnointmentItem, Keyword, Tooltip, TooltipData, TooltipInput, TooltipNode } from '@poe2-toolkit/tooltip-core';
import { classifyNode, shownNode } from '@poe2-toolkit/tree-core';
import type { TreeData } from '@poe2-toolkit/tree-core';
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

/** The stages of a pick, or null when the tree or the data has no such node or keyword. */
export function tooltipStages(pick: TooltipPick, tree: TreeData, tooltips: TooltipData): TooltipStages | null {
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

function withUse(head: Pick<TooltipStages, 'title' | 'badges' | 'input'>, tooltip: Tooltip, tooltips: TooltipData): TooltipStages {
  const spans = [tooltip.title, ...tooltip.sections.flat()].flat();
  const colours = Object.fromEntries(
    [...new Set(spans.map((span) => span.colour))].flatMap((colour) => (colour in tooltips.colours ? [[colour, tooltips.colours[colour]!]] : [])),
  );
  const keywords = Object.fromEntries(
    [...new Set(spans.flatMap((span) => (span.keyword ? [span.keyword] : [])))].map((id) => [id, tooltips.keywords[id]!]),
  );
  const art = tooltip.header ? [tooltip.header.left, tooltip.header.middle, tooltip.header.right] : [];

  return { ...head, tooltip, used: { colours, keywords, art, anointments: tooltip.anointment } };
}

/**
 * Builds a tooltip from what it is given. The layout follows the game: which header a node kind draws, which colour each
 * part is in. The game's client decides these, not its data, so they are set here and checked against the game.
 */

import { classifyNode } from '@poe2-toolkit/tree-core';
import type { NodeKind } from '@poe2-toolkit/tree-core';

import { markupLines } from './markup.js';
import type { PassiveFrame, Tooltip, TooltipData, TooltipInput, TooltipNode } from './types.js';

/**
 * The header each node kind draws. Normal, notable, keystone and jewel sockets have art of their own; an ascendancy node
 * draws the notable or normal header (checked in game), everything else the normal one.
 */
export const NODE_FRAMES: Readonly<Record<NodeKind, PassiveFrame>> = {
  normal: 'normal',
  notable: 'notable',
  keystone: 'keystone',
  mastery: 'normal',
  jewel: 'jewel',
  attribute: 'normal',
  classStart: 'normal',
  ascendancyStart: 'normal',
  ascendancyNormal: 'normal',
  ascendancyNotable: 'notable',
};

/** The colours of a tooltip's parts, as keys of {@link TooltipData.colours}. */
export const TOOLTIP_COLOURS = {
  /** A passive node's name. */
  nodeTitle: 'skillpopuptitle',
  /** A passive node's stat lines. */
  nodeStats: 'magic',
  /** A passive node's flavour text, in italics. */
  nodeFlavour: 'unique',
  /** A keyword popup's title. */
  keywordTitle: 'skillpopuptitle',
  /**
   * A keyword popup's text. No markup colour of the game's is this one: it is measured from GGG's own web passive tree,
   * and it is the colour of a gem's description too.
   */
  keywordText: '#baad86',
} as const;

/**
 * The tooltip for a passive tree node or a keyword popup. A linked word in it carries the key of its popup
 * ({@link Span.keyword}): `buildTooltip({ kind: 'keyword', id })` builds that one the same way.
 *
 * @throws when a keyword id is not in `data.keywords`.
 */
export function buildTooltip(input: TooltipInput, data: TooltipData): Tooltip {
  return input.kind === 'node' ? nodeTooltip(input.node, data) : keywordTooltip(input.id, data);
}

function nodeTooltip(node: TooltipNode, data: TooltipData): Tooltip {
  const frame = NODE_FRAMES[classifyNode(node)];
  const stats = (node.statsMarkup ?? node.stats).flatMap((stat) => markupLines(stat, TOOLTIP_COLOURS.nodeStats, data));
  const flavour = node.flavourText ? markupLines(node.flavourText, TOOLTIP_COLOURS.nodeFlavour, data, { italic: true }) : [];

  return {
    frame,
    header: data.art.passive.headers[frame],
    title: markupLines(node.nameMarkup ?? node.name, TOOLTIP_COLOURS.nodeTitle, data).flat(),
    sections: [stats, flavour].filter((section) => section.length > 0),
    anointment: (node.recipe ?? []).flatMap((name) => (Object.hasOwn(data.anointments, name) ? [data.anointments[name]!] : [])),
    align: 'left',
  };
}

function keywordTooltip(id: string, data: TooltipData): Tooltip {
  // Own keys only: an id like "constructor" must not find the object's prototype.
  const keyword = Object.hasOwn(data.keywords, id) ? data.keywords[id] : undefined;

  if (!keyword) {
    throw new Error(`no keyword popup "${id}"`);
  }

  return {
    frame: null,
    header: null,
    title: [{ text: keyword.term, colour: TOOLTIP_COLOURS.keywordTitle }],
    sections: [markupLines(keyword.definition, TOOLTIP_COLOURS.keywordText, data)],
    anointment: [],
    align: 'center',
  };
}
